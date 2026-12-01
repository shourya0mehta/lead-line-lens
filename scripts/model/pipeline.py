#!/usr/bin/env python3
"""Lead Line Lens: data + model pipeline.

Downloads NYC's lead service line inventory (NYC Open Data jqfp-uff7) and PLUTO
(64uk-42ks, building age/type/location), trains a model that estimates how likely
each "unknown" line is to be lead, checks it with spatial cross-validation, and
writes the files the site uses:

  data/estimates.csv      one row per unknown line (seeded into Supabase)
  public/data/grid.json   200 m dot map of the whole city
  src/data/model.json     headline numbers + evaluation for the How it works page

Run from the repo root:  python3 scripts/model/pipeline.py
Downloads are cached in .cache/ (or $LLENS_CACHE). Takes a few minutes.
"""
import json
import math
import os
import ssl
import time
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.spatial import cKDTree
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.inspection import permutation_importance
from sklearn.isotonic import IsotonicRegression
from sklearn.metrics import brier_score_loss, roc_auc_score
from sklearn.model_selection import GroupKFold

ROOT = Path(__file__).resolve().parents[2]
CACHE = Path(os.environ.get("LLENS_CACHE", ROOT / ".cache"))
CACHE.mkdir(parents=True, exist_ok=True)

# Simple local projection (meters). The site uses the same numbers to place a searched address on the map.
LON0, LAT0 = -74.27, 40.93
KX = math.cos(math.radians(40.70)) * 111320.0
KY = 110574.0
CELL = 200  # map cell size in meters
WIDTH, HEIGHT = 48000, 50000

VERIFIED = {"Excavation", "Field Inspection", "Customer Identification"}
MATERIALS = {
    "Lead": "lead",
    "Non-Lead": "nonlead",
    "Galvanized Service Line Requiring Replacement": "grr",
    "Unknown - Lead Status Unknown": "unknown",
    "Non-Applicable": "na",
}
BORO = {1: "Manhattan", 2: "Bronx", 3: "Brooklyn", 4: "Queens", 5: "Staten Island"}

CA = os.environ.get("SSL_CERT_FILE") or ("/root/.ccr/ca-bundle.crt" if Path("/root/.ccr/ca-bundle.crt").exists() else None)
CTX = ssl.create_default_context(cafile=CA) if CA else ssl.create_default_context()


def log(*a):
    print(time.strftime("%H:%M:%S"), *a, flush=True)


def get_json(url):
    for attempt in range(6):
        try:
            with urllib.request.urlopen(url, timeout=180, context=CTX) as r:
                return json.load(r)
        except Exception as e:  # network hiccups: back off and retry
            log("  retry", attempt + 1, type(e).__name__, e)
            time.sleep(4 * (attempt + 1))
    raise SystemExit(f"Failed to download {url}")


def soda(dataset, select, where=None, page=50000):
    rows, offset = [], 0
    while True:
        params = {"$select": select, "$order": ":id", "$limit": page, "$offset": offset}
        if where:
            params["$where"] = where
        batch = get_json(f"https://data.cityofnewyork.us/resource/{dataset}.json?" + urllib.parse.urlencode(params))
        rows.extend(batch)
        log(f"  {dataset}: {len(rows):,} rows")
        if len(batch) < page:
            return pd.DataFrame(rows)
        offset += page


def cached(name, fetch):
    path = CACHE / f"{name}.csv"
    if path.exists():
        return pd.read_csv(path, dtype=str, keep_default_na=False, na_values=[""])
    df = fetch()
    df.to_csv(path, index=False)
    return pd.read_csv(path, dtype=str, keep_default_na=False, na_values=[""])


def knn_share(tree, values, pts, k, self_pos):
    """Share of `values` among the k nearest tree points, skipping the point itself when it is in the tree."""
    d, idx = tree.query(pts, k=k + 1)
    is_self = idx == self_pos[:, None]
    no_self = ~is_self.any(axis=1)
    is_self[no_self, -1] = True  # no self in the list: drop the farthest instead, so k remain
    keep = ~is_self
    share = (values[idx] * keep).sum(axis=1) / k
    nearest = np.where(keep, d, np.inf).min(axis=1)
    return share, nearest


def label_features(train_xy, train_y, pts, self_pos):
    """Neighbor features that use checked (verified) lines. Only ever built from the training side of a split."""
    tree = cKDTree(train_xy)
    yv = train_y.astype(float)
    s10, _ = knn_share(tree, yv, pts, 10, self_pos)
    s50, _ = knn_share(tree, yv, pts, 50, self_pos)
    lead_mask = train_y == 1
    lead_pos = np.full(len(train_y), -1)
    lead_pos[lead_mask] = np.arange(lead_mask.sum())
    self_in_lead = np.where(self_pos >= 0, lead_pos[np.clip(self_pos, 0, None)], -1)
    ltree = cKDTree(train_xy[lead_mask])
    d, idx = ltree.query(pts, k=2)
    dist = np.where(idx[:, 0] == self_in_lead, d[:, 1], d[:, 0])
    return {"near_lead_10": s10, "near_lead_50": s50, "dist_lead_log": np.log1p(dist)}


FEATURES = [
    "near_lead_10", "near_lead_50", "dist_lead_log", "rec_lead_25", "year_built", "bclass", "units_res",
    "num_floors", "lot_area_log", "bldg_area_log", "landuse", "boro", "x", "y",
]
CATEGORICAL = {"bclass", "landuse", "boro"}
FRIENDLY = {
    "near_lead_10": "Lead share among the 10 nearest checked lines",
    "near_lead_50": "Lead share among the 50 nearest checked lines",
    "dist_lead_log": "Distance to the nearest checked lead line",
    "rec_lead_25": "Lead share in nearby city records",
    "year_built": "Year the building was built",
    "bclass": "Building type",
    "units_res": "Number of apartments",
    "num_floors": "Number of floors",
    "lot_area_log": "Lot size",
    "bldg_area_log": "Building size",
    "landuse": "Land use",
    "boro": "Borough",
    "location": "Exact location",
}


def matrix(frame, feats):
    X = pd.DataFrame({c: frame[c].values for c in FEATURES if c not in feats})
    for c, v in feats.items():
        X[c] = v
    return X[FEATURES].astype(float)


def new_model():
    return HistGradientBoostingClassifier(
        max_iter=350, learning_rate=0.06, max_leaf_nodes=48, min_samples_leaf=80, l2_regularization=1.0,
        categorical_features=[c in CATEGORICAL for c in FEATURES], random_state=0,
    )


def main():
    log("Downloading lead service line inventory (jqfp-uff7)")
    lsl = cached("lsl", lambda: soda("jqfp-uff7", "tbbl,material,record_ty"))
    log("Downloading PLUTO (64uk-42ks)")
    pluto = cached("pluto", lambda: soda(
        "64uk-42ks", "bbl,latitude,longitude,yearbuilt,bldgclass,unitsres,numfloors,lotarea,bldgarea,landuse,zipcode",
        where="latitude IS NOT NULL"))
    meta = get_json("https://data.cityofnewyork.us/api/views/jqfp-uff7.json")
    updated = datetime.fromtimestamp(meta.get("rowsUpdatedAt") or meta.get("viewLastModified"), tz=timezone.utc)

    lsl["bbl"] = lsl["tbbl"].str.strip()
    pluto["bbl"] = pluto["bbl"].str.split(".").str[0].str.zfill(10)
    pluto = pluto.drop_duplicates("bbl")
    df = lsl.merge(pluto, on="bbl", how="left")
    for c in ["latitude", "longitude", "yearbuilt", "unitsres", "numfloors", "lotarea", "bldgarea", "landuse"]:
        df[c] = pd.to_numeric(df[c], errors="coerce")
    df["mat"] = df["material"].map(MATERIALS).fillna("other")
    log("materials:", df["mat"].value_counts().to_dict())
    log("record types:", df["record_ty"].value_counts().to_dict())

    df["year_built"] = df["yearbuilt"].where(df["yearbuilt"] >= 1800)
    df["units_res"] = df["unitsres"]
    df["num_floors"] = df["numfloors"]
    df["lot_area_log"] = np.log1p(df["lotarea"])
    df["bldg_area_log"] = np.log1p(df["bldgarea"])
    letters = df["bldgclass"].fillna("").str[:1]
    codes = {l: i for i, l in enumerate(sorted(set(letters) - {""}))}
    df["bclass"] = letters.map(codes).astype(float)
    df["boro"] = pd.to_numeric(df["bbl"].str[0], errors="coerce")
    df["x"] = (df["longitude"] - LON0) * KX
    df["y"] = (LAT0 - df["latitude"]) * KY
    has_xy = df["x"].between(0, WIDTH - 1) & df["y"].between(0, HEIGHT - 1)
    log(f"matched to PLUTO with coordinates: {has_xy.mean():.1%}")

    # Lead share in nearby *city records* (not the verified labels), skipping the property itself.
    rec_mask = has_xy & (df["record_ty"] == "Records") & df["mat"].isin(["lead", "nonlead", "grr"])
    rec = df[rec_mask]
    rec_pos = np.full(len(df), -1)
    rec_pos[np.flatnonzero(rec_mask.values)] = np.arange(len(rec))
    xy_idx = np.flatnonzero(has_xy.values)
    share, _ = knn_share(cKDTree(rec[["x", "y"]].values), (rec["mat"] == "lead").values.astype(float),
                         df.loc[has_xy, ["x", "y"]].values, 25, rec_pos[xy_idx])
    df["rec_lead_25"] = np.nan
    df.loc[has_xy, "rec_lead_25"] = share

    # Training data: lines a crew or inspector actually saw, with a known material.
    train = df[has_xy & df["record_ty"].isin(VERIFIED) & df["mat"].isin(["lead", "nonlead"])].reset_index(drop=True)
    y = (train["mat"] == "lead").astype(int).values
    log(f"training lines: {len(train):,} ({y.mean():.1%} lead)")
    groups = (np.floor(train["x"] / 2000) * 1000 + np.floor(train["y"] / 2000)).astype(int).values
    folds = list(GroupKFold(n_splits=5).split(train, y, groups))
    xy = train[["x", "y"]].values

    oof = np.zeros(len(train))
    last = None
    for k, (a, b) in enumerate(folds):
        fa = label_features(xy[a], y[a], xy[a], np.arange(len(a)))
        fb = label_features(xy[a], y[a], xy[b], np.full(len(b), -1))
        m = new_model().fit(matrix(train.iloc[a], fa), y[a])
        Xb = matrix(train.iloc[b], fb)
        oof[b] = m.predict_proba(Xb)[:, 1]
        last = (m, Xb, y[b])
        log(f"fold {k + 1}: AUC {roc_auc_score(y[b], oof[b]):.3f} on {len(b):,} lines")

    # Cross-fitted calibration check: calibrate each fold with the other folds' predictions.
    oof_cal = np.zeros_like(oof)
    for a, b in folds:
        oof_cal[b] = IsotonicRegression(out_of_bounds="clip", y_min=0, y_max=1).fit(oof[a], y[a]).predict(oof[b])
    brier_raw, brier_cal = brier_score_loss(y, oof), brier_score_loss(y, oof_cal)
    use_cal = brier_cal < brier_raw - 0.0005
    scores = oof_cal if use_cal else oof
    log(f"Brier raw {brier_raw:.4f}, calibrated {brier_cal:.4f} -> using {'calibrated' if use_cal else 'raw'}")

    # Ranking quality uses the raw scores (calibration is a step function and would create ties);
    # calibration and Brier use the calibrated probabilities the site shows.
    yb = train["year_built"].fillna(train["year_built"].median()).values
    rng = np.random.default_rng(0)
    tiebreak = rng.random(len(yb))
    auc = roc_auc_score(y, oof)
    auc_yb = roc_auc_score(y, -yb + tiebreak * 1e-3)
    order_m = np.argsort(-oof, kind="stable")
    order_y = np.lexsort((tiebreak, yb))  # oldest first, random among the same year
    hit = []
    for digs in [1000, 5000, 10000, 25000, 50000]:
        hit.append({"digs": digs, "model": round(float(y[order_m[:digs]].mean()), 3),
                    "year_built": round(float(y[order_y[:digs]].mean()), 3), "random": round(float(y.mean()), 3)})
    calib = []
    for lo in np.arange(0, 1, 0.1):
        sel = (scores >= lo) & (scores < lo + 0.1 if lo < 0.9 else scores <= 1)
        if sel.sum() >= 30:
            calib.append({"from": round(float(lo), 1), "to": round(float(lo + 0.1), 1), "n": int(sel.sum()),
                          "predicted": round(float(scores[sel].mean()), 3), "observed": round(float(y[sel].mean()), 3)})
    log(f"spatial CV AUC {auc:.3f} (year built alone {auc_yb:.3f}); hit rates {hit}")

    m, Xb, yb_last = last
    sample = rng.choice(len(Xb), size=min(15000, len(Xb)), replace=False)
    pi = permutation_importance(m, Xb.iloc[sample], yb_last[sample], scoring="roc_auc", n_repeats=3, random_state=0)
    imp = dict(zip(FEATURES, pi.importances_mean))
    imp["location"] = imp.pop("x") + imp.pop("y")
    importance = [{"feature": FRIENDLY[f], "key": f, "value": round(float(v), 4)}
                  for f, v in sorted(imp.items(), key=lambda kv: -kv[1]) if v > 0][:7]

    # Final model on every checked line, then score every unknown line.
    f_all = label_features(xy, y, xy, np.arange(len(train)))
    model = new_model().fit(matrix(train, f_all), y)
    iso = IsotonicRegression(out_of_bounds="clip", y_min=0, y_max=1).fit(oof, y) if use_cal else None
    un = df[has_xy & (df["mat"] == "unknown")].reset_index(drop=True)
    f_un = label_features(xy, y, un[["x", "y"]].values, np.full(len(un), -1))
    p = model.predict_proba(matrix(un, f_un))[:, 1]
    if iso is not None:
        p = iso.predict(p)
    un["p"] = np.clip(p, 0.01, 0.99)
    un["p_lead"] = np.round(un["p"] * 100).astype(int)
    un["near_lead"] = np.round(f_un["near_lead_10"] * 10).astype(int)
    out = un[["bbl", "p_lead"]].copy()
    out["year_built"] = un["year_built"].astype("Int64")
    out["near_lead"] = un["near_lead"]
    (ROOT / "data").mkdir(exist_ok=True)
    out.sort_values("bbl").to_csv(ROOT / "data" / "estimates.csv", index=False)
    # Static copy for the site to fall back on if Supabase is paused or unreachable:
    # public/data/estimates/<first 3 digits of the BBL>.json  ->  {"bbl": [p_lead, year_built, near_lead]}
    shard_dir = ROOT / "public" / "data" / "estimates"
    shard_dir.mkdir(parents=True, exist_ok=True)
    for prefix, part in out.groupby(out["bbl"].str[:3]):
        rows = {r.bbl: [int(r.p_lead), None if pd.isna(r.year_built) else int(r.year_built), int(r.near_lead)]
                for r in part.itertuples()}
        (shard_dir / f"{prefix}.json").write_text(json.dumps(rows, separators=(",", ":")))
    log(f"scored {len(out):,} unknown lines; expected lead {un['p'].sum():,.0f}")

    # Dot map: every 200 m cell with properties in it.
    g = df[has_xy].merge(un[["bbl", "p"]], on="bbl", how="left")
    g["c"] = (g["x"] // CELL).astype(int)
    g["r"] = (g["y"] // CELL).astype(int)
    for k in ["lead", "grr", "unknown", "nonlead", "na"]:
        g[k] = (g["mat"] == k).astype(int)
    g["est"] = g["p"].fillna(0)
    agg = g.groupby(["c", "r"]).agg(total=("bbl", "size"), lead=("lead", "sum"), grr=("grr", "sum"),
                                     unknown=("unknown", "sum"), nonlead=("nonlead", "sum"), na=("na", "sum"),
                                     est=("est", "sum"), boro=("boro", "median")).reset_index()
    zips = g.dropna(subset=["zipcode"]).groupby(["c", "r"])["zipcode"].agg(lambda s: s.value_counts().index[0])
    agg = agg.merge(zips.rename("zip").reset_index(), on=["c", "r"], how="left")
    cells = [[int(r.c), int(r.r), int(r.total), int(r.lead), int(r.grr), int(r.unknown), int(r.nonlead), int(r.na),
              int(round(r.est * 10)), int(r.zip) if isinstance(r.zip, str) and r.zip.isdigit() else 0,
              int(r.boro) if not math.isnan(r.boro) else 0] for r in agg.itertuples()]
    boroughs = []
    for b, name in BORO.items():
        s = df[df["boro"] == b]
        boroughs.append({"boro": b, "name": name, "total": int(len(s)),
                         **{k: int((s["mat"] == k).sum()) for k in ["lead", "grr", "unknown", "nonlead", "na"]},
                         "expected": int(round(un.loc[un["boro"] == b, "p"].sum()))})
    grid = {"cell": CELL, "cols": WIDTH // CELL, "rows": HEIGHT // CELL,
            "projection": {"lon0": LON0, "lat0": LAT0, "kx": KX, "ky": KY},
            "fields": ["c", "r", "total", "lead", "grr", "unknown", "nonlead", "na", "est10", "zip", "boro"],
            "cells": cells, "boroughs": boroughs}
    (ROOT / "public" / "data").mkdir(parents=True, exist_ok=True)
    (ROOT / "public" / "data" / "grid.json").write_text(json.dumps(grid, separators=(",", ":")))
    log(f"grid: {len(cells):,} cells")

    hist = np.histogram(un["p"], bins=np.linspace(0, 1, 11))[0].tolist()
    counts = df["mat"].value_counts()
    summary = {
        "version": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "data_as_of": updated.strftime("%Y-%m-%d"),
        "counts": {"properties": int(len(df)), **{k: int(counts.get(k, 0)) for k in ["lead", "grr", "unknown", "nonlead", "na"]},
                   "training": int(len(train)), "training_lead": int(y.sum())},
        "unknown": {"scored": int(len(un)), "expected_lead": int(round(un["p"].sum())),
                    "likely_lead": int((un["p"] >= 0.5).sum()), "histogram": hist,
                    "percentiles": [int(round(v)) for v in np.percentile(un["p_lead"], np.arange(0, 101))]},
        "cv": {"folds": 5, "block_km": 2, "auc": round(float(auc), 3), "auc_year_built": round(float(auc_yb), 3),
               "brier": round(float(brier_score_loss(y, scores)), 4), "base_rate": round(float(y.mean()), 3),
               "calibrated": bool(use_cal)},
        "calibration": calib,
        "hit_rate": hit,
        "importance": importance,
        "boroughs": boroughs,
    }
    (ROOT / "src" / "data").mkdir(parents=True, exist_ok=True)
    (ROOT / "src" / "data" / "model.json").write_text(json.dumps(summary, indent=2))
    log("done:", json.dumps(summary["cv"]), json.dumps(summary["unknown"]))


if __name__ == "__main__":
    main()
