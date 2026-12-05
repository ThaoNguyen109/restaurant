import React, { useState, useRef, useEffect } from 'react'
import '../../styles/components/AdminFilterCard.css'

/**
 * 1. FILTER DROPDOWN PILL
 * Displays a pill button: "[Label]: [Selected Option] (Count) ⌵"
 * Opens a stylish dropdown menu on click.
 */
export function FilterDropdownPill({
  id,
  label,
  value,
  onChange,
  options = [],
  defaultValue = 'ALL',
  icon = null,
  disabled = false,
}) {
  const [isOpen, setIsOpen] = useState(false)
  const pillRef = useRef(null)

  // Close on outside click
  useEffect(() => {
    if (!isOpen) return
    const handleClickOutside = (e) => {
      if (pillRef.current && !pillRef.current.contains(e.target)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [isOpen])

  // Find active option
  const selectedOption = options.find((opt) => String(opt.value) === String(value)) || options[0] || {
    value,
    label: value,
  }

  const isDefault =
    value === defaultValue ||
    value === '' ||
    value === 'ALL' ||
    value === undefined ||
    value === null

  const handleSelect = (optVal) => {
    onChange?.(optVal)
    setIsOpen(false)
  }

  return (
    <div className="admin-filter-pill" ref={pillRef}>
      <button
        type="button"
        className={`admin-filter-pill-btn ${!isDefault ? 'active' : ''} ${isOpen ? 'open' : ''}`}
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
        disabled={disabled}
      >
        {icon && <span className="admin-filter-pill-icon">{icon}</span>}
        {label && <span className="admin-filter-pill-label">{label}:</span>}
        <span className="admin-filter-pill-val">{selectedOption.label}</span>
        {selectedOption.count !== undefined && selectedOption.count !== null && (
          <span className="admin-filter-pill-count">({selectedOption.count})</span>
        )}
        <svg
          className={`admin-filter-pill-chevron ${isOpen ? 'open' : ''}`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {isOpen && (
        <div className="admin-filter-dropdown-menu">
          {options.map((opt) => {
            const isSelected = String(opt.value) === String(value)
            return (
              <button
                key={opt.value}
                type="button"
                className={`admin-filter-dropdown-item ${isSelected ? 'selected' : ''}`}
                onClick={() => handleSelect(opt.value)}
              >
                <div className="admin-filter-item-left">
                  {isSelected ? (
                    <svg
                      className="admin-filter-check-icon"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  ) : (
                    <span style={{ width: 14 }} />
                  )}
                  <span>{opt.label}</span>
                </div>
                {opt.count !== undefined && opt.count !== null && (
                  <span className="admin-filter-option-count">{opt.count}</span>
                )}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

/**
 * 2. DATE RANGE PILL
 * Displays date range selection in a clean pill: "Từ: [date] → Đến: [date]"
 */
export function FilterDateRangePill({
  startDate = '',
  endDate = '',
  onStartDateChange,
  onEndDateChange,
  onClear,
  label = 'Khoảng ngày',
}) {
  const hasValue = Boolean(startDate || endDate)

  return (
    <div className={`admin-filter-date-range-pill ${hasValue ? 'active' : ''}`}>
      {label && <span className="admin-filter-date-label">{label}:</span>}
      <input
        type="date"
        className="admin-filter-date-input"
        value={startDate}
        onChange={(e) => onStartDateChange?.(e.target.value)}
        title="Từ ngày"
      />
      <span className="admin-filter-date-arrow">→</span>
      <input
        type="date"
        className="admin-filter-date-input"
        value={endDate}
        onChange={(e) => onEndDateChange?.(e.target.value)}
        title="Đến ngày"
      />
      {hasValue && (
        <button
          type="button"
          className="admin-filter-date-clear"
          onClick={() => {
            onStartDateChange?.('')
            onEndDateChange?.('')
            onClear?.()
          }}
          title="Xóa khoảng ngày"
        >
          ✕
        </button>
      )}
    </div>
  )
}

/**
 * 3. SEGMENTED PILL (E.g. View mode toggle: Sơ đồ | Bảng)
 */
export function FilterSegmentedPill({ options = [], value, onChange }) {
  return (
    <div className="admin-filter-segmented-pill">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          className={`admin-filter-segmented-btn ${value === opt.value ? 'active' : ''}`}
          onClick={() => onChange?.(opt.value)}
        >
          {opt.icon && <span style={{ marginRight: 4 }}>{opt.icon}</span>}
          {opt.label}
        </button>
      ))}
    </div>
  )
}

/**
 * 4. MAIN ADMIN FILTER CARD
 */
export default function AdminFilterCard({
  // Search
  searchPlaceholder = 'Tìm kiếm...',
  searchValue = '',
  onSearchChange,
  onSearchClear,

  // Array of filter configs:
  // [{ id, label, value, onChange, defaultValue, options: [{ value, label, count }] }]
  filters = [],

  // Custom child elements (e.g. date range, segmented buttons)
  children,

  // Reset
  onReset,
  hasActiveFilters = false,
  resetLabel = 'Xóa lọc',

  // Right-hand slots
  extraRight,
  totalResults,

  className = '',
  style = {},
}) {
  // Determine if there is any active filter or search text
  const isSearchActive = Boolean(searchValue && searchValue.trim() !== '')
  const anyFilterActive =
    hasActiveFilters ||
    isSearchActive ||
    filters.some((f) => {
      const def = f.defaultValue !== undefined ? f.defaultValue : 'ALL'
      return f.value !== undefined && f.value !== null && f.value !== '' && f.value !== def
    })

  const handleClearSearch = () => {
    if (onSearchClear) {
      onSearchClear()
    } else if (onSearchChange) {
      onSearchChange('')
    }
  }

  return (
    <div className={`admin-filter-card ${className}`} style={style}>
      {/* ── TOP SEARCH ROW ── */}
      <div className="admin-filter-search-row">
        <span className="admin-filter-search-icon">
          <svg
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
        </span>

        <input
          type="text"
          className="admin-filter-search-input"
          placeholder={searchPlaceholder}
          value={searchValue}
          onChange={(e) => onSearchChange?.(e.target.value)}
        />

        {isSearchActive && (
          <button
            type="button"
            className="admin-filter-search-clear"
            onClick={handleClearSearch}
            title="Xóa tìm kiếm"
          >
            ✕
          </button>
        )}
      </div>

      {/* ── SUBTLE DIVIDER ── */}
      <div className="admin-filter-divider" />

      {/* ── BOTTOM FILTERS ROW ── */}
      <div className="admin-filter-bottom-row">
        <div className="admin-filter-pills-group">
          {/* Render declarative filter pills */}
          {filters.map((f, idx) => (
            <FilterDropdownPill
              key={f.id || f.key || idx}
              label={f.label}
              value={f.value}
              onChange={f.onChange}
              options={f.options}
              defaultValue={f.defaultValue}
              icon={f.icon}
              disabled={f.disabled}
            />
          ))}

          {/* Render custom children (e.g. date picker, custom pills) */}
          {children}

          {/* Reset button */}
          {anyFilterActive && onReset && (
            <button
              type="button"
              className="admin-filter-reset-btn"
              onClick={onReset}
              title="Đặt lại tất cả bộ lọc"
            >
              <span>✕</span>
              <span>{resetLabel}</span>
            </button>
          )}
        </div>

        {/* Right side info or extra actions */}
        {(extraRight || totalResults !== undefined) && (
          <div className="admin-filter-right-group">
            {totalResults !== undefined && (
              <span className="admin-filter-count-badge">
                Tìm thấy <strong>{totalResults}</strong> kết quả
              </span>
            )}
            {extraRight}
          </div>
        )}
      </div>
    </div>
  )
}

// Attach subcomponents for composition
AdminFilterCard.Pill = FilterDropdownPill
AdminFilterCard.DateRange = FilterDateRangePill
AdminFilterCard.Segmented = FilterSegmentedPill
