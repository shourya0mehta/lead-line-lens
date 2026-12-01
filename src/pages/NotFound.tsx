import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <section className="wrap notfound">
      <h1 className="page-title">Nothing marked out here</h1>
      <p className="lede">That page doesn&apos;t exist. The address lookup does.</p>
      <p>
        <Link className="btn btn-primary" to="/check">Check an address</Link>
      </p>
    </section>
  )
}
