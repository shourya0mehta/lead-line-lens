import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { suggestAddresses, type Suggestion } from '../lib/serviceLines'
import { boroughFromBBL, titleCase } from '../lib/statusInfo'

interface Props {
  initialValue?: string
  onSearch: (address: string, bbl?: string) => void
  busy?: boolean
  size?: 'large' | 'normal'
  autoFocus?: boolean
}

// An address box with type-ahead. Suggestions come straight from the city's list of addresses, so picking one
// always finds a record. Typing a full address and pressing Enter still works without picking.
export default function AddressSearch({ initialValue = '', onSearch, busy = false, size = 'normal', autoFocus = false }: Props) {
  const [value, setValue] = useState(initialValue)
  const [items, setItems] = useState<Suggestion[]>([])
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const id = useId()
  const listId = `${id}-list`
  const timer = useRef<number | undefined>(undefined)
  const request = useRef<AbortController | null>(null)
  const input = useRef<HTMLInputElement>(null)

  useEffect(
    () => () => {
      window.clearTimeout(timer.current)
      request.current?.abort()
    },
    [],
  )

  function handleChange(next: string) {
    setValue(next)
    setActive(-1)
    window.clearTimeout(timer.current)
    request.current?.abort()
    if (next.trim().length < 4 || !/\d/.test(next)) {
      setItems([])
      setOpen(false)
      return
    }
    timer.current = window.setTimeout(() => {
      const ctrl = new AbortController()
      request.current = ctrl
      suggestAddresses(next, ctrl.signal)
        .then((found) => {
          if (ctrl.signal.aborted) return
          setItems(found)
          setOpen(found.length > 0)
        })
        .catch(() => {
          /* suggestions are a convenience; the search itself still works */
        })
    }, 200)
  }

  function choose(s: Suggestion) {
    const address = titleCase(s.address)
    setValue(address)
    setOpen(false)
    onSearch(address, s.tbbl)
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (!open || items.length === 0) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => (a + 1) % items.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => (a <= 0 ? items.length - 1 : a - 1))
    } else if (e.key === 'Escape') {
      setOpen(false)
      setActive(-1)
    } else if (e.key === 'Enter' && active >= 0) {
      e.preventDefault()
      choose(items[active])
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const trimmed = value.trim()
    if (!trimmed) {
      input.current?.focus()
      return
    }
    setOpen(false)
    onSearch(trimmed)
  }

  return (
    <form className={`search search-${size}`} onSubmit={handleSubmit} role="search">
      <label htmlFor={`${id}-input`} className="visually-hidden">
        Street address in New York City
      </label>
      <div className="search-field">
        <input
          ref={input}
          id={`${id}-input`}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
          value={value}
          onChange={(e) => handleChange(e.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => items.length > 0 && setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 120)}
          placeholder="Street address, like 175 W Broadway"
          autoComplete="off"
          spellCheck={false}
          autoFocus={autoFocus}
        />
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Checking…' : 'Check'}
        </button>
      </div>
      {open && (
        <ul id={listId} role="listbox" className="search-list" aria-label="Matching addresses">
          {items.map((s, i) => (
            <li
              key={s.tbbl}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              className={i === active ? 'is-active' : undefined}
              onMouseDown={(e) => {
                e.preventDefault()
                choose(s)
              }}
              onMouseEnter={() => setActive(i)}
            >
              <span className="search-option-address">{titleCase(s.address)}</span>
              <span className="search-option-boro">{boroughFromBBL(s.tbbl)}</span>
            </li>
          ))}
        </ul>
      )}
    </form>
  )
}
