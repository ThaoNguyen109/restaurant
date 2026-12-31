import React, { useState, useRef, useEffect } from 'react'
import '../../styles/components/AdminFilterCard.css'

/**
 * 1. FILTER DROPDOWN PILL
 * Displays a unified 42px filter select: "[Label]: [Selected Option] (Count) ▾"
 */
export function FilterDropdownPill({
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

  useEffect(() => {
    if (!isOpen) return
    const handleClickOutside = (e) => {
      if (pillRef.current && !pillRef.current.contains(e.target)) {
        setIsOpen(false)
      }
    }
    const handleEscape = (e) => {
      if (e.key === 'Escape') setIsOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [isOpen])

  const selectedOption =
    options.find((opt) => String(opt.value) === String(value)) ||
    options[0] || { value, label: value }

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
        aria-expanded={isOpen}
        aria-haspopup="listbox"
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
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {isOpen && (
        <div className="admin-filter-dropdown-menu" role="listbox">
          {options.map((opt) => {
            const isSelected = String(opt.value) === String(value)
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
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
                    <span className="admin-filter-check-spacer" />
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
 * Displays date range selection in a unified 42px pill: "Từ: [date] → Đến: [date]"
 */
export function FilterDateRangePill({
  startDate = '',
  endDate = '',
  onStartDateChange,
  onEndDateChange,
  onClear,
  label = 'Thời gian',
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
        aria-label="Từ ngày"
      />
      <span className="admin-filter-date-arrow">→</span>
      <input
        type="date"
        className="admin-filter-date-input"
        value={endDate}
        onChange={(e) => onEndDateChange?.(e.target.value)}
        title="Đến ngày"
        aria-label="Đến ngày"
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
          aria-label="Xóa khoảng ngày"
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
          {opt.icon && <span className="admin-filter-seg-icon">{opt.icon}</span>}
          <span>{opt.label}</span>
        </button>
      ))}
    </div>
  )
}

/**
 * 4. ACTIVE FILTER CHIPS BAR
 */
export function ActiveFilterChips({ chips = [], onReset, resetLabel = 'Xóa tất cả' }) {
  if (!chips.length) return null

  return (
    <div className="admin-filter-chips-row" aria-label="Bộ lọc đang áp dụng">
      <span className="admin-filter-chips-label">Đang lọc:</span>
      <div className="admin-filter-chips-list">
        {chips.map((chip) => (
          <span key={chip.key} className="admin-filter-chip">
            <span className="admin-filter-chip-text">
              {chip.label}: <strong>{chip.valueLabel}</strong>
            </span>
            <button
              type="button"
              className="admin-filter-chip-remove"
              onClick={chip.onRemove}
              title={`Bỏ lọc ${chip.label}`}
              aria-label={`Bỏ lọc ${chip.label}`}
            >
              ✕
            </button>
          </span>
        ))}
        {onReset && (
          <button
            type="button"
            className="admin-filter-chips-clear-all"
            onClick={onReset}
          >
            {resetLabel}
          </button>
        )}
      </div>
    </div>
  )
}

/**
 * 5. MAIN ADMIN FILTER BAR
 * Unified Search Bar + Filter Dropdowns + Advanced Filter Popover + Result Count + Active Chips
 */
export default function AdminFilterCard({
  // Search
  searchPlaceholder = 'Tìm kiếm...',
  searchValue = '',
  onSearchChange,
  onSearchClear,

  // Declarative filter dropdowns
  filters = [],

  // Optional extra active chips (e.g. date range)
  extraChips = [],

  // Optional advanced filter popover content
  advancedContent = null,
  advancedLabel = 'Bộ lọc nâng cao',
  advancedCount = 0,

  // Custom inline children (e.g. date range, segmented buttons)
  children,

  // Reset
  onReset,
  hasActiveFilters = false,
  resetLabel = 'Xóa tất cả',

  // Right-hand slots
  extraRight,
  totalResults,

  className = '',
  style = {},
}) {
  const [advancedOpen, setAdvancedOpen] = useState(false)
  const advRef = useRef(null)

  useEffect(() => {
    if (!advancedOpen) return
    const handleOutside = (e) => {
      if (advRef.current && !advRef.current.contains(e.target)) {
        setAdvancedOpen(false)
      }
    }
    const handleEscape = (e) => {
      if (e.key === 'Escape') setAdvancedOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [advancedOpen])

  const isSearchActive = Boolean(searchValue && searchValue.trim() !== '')

  const handleClearSearch = () => {
    if (onSearchClear) {
      onSearchClear()
    } else if (onSearchChange) {
      onSearchChange('')
    }
  }

  // Build active filter chips automatically from non-default filters + search + extraChips
  const derivedChips = []

  if (isSearchActive) {
    derivedChips.push({
      key: '__search__',
      label: 'Tìm kiếm',
      valueLabel: searchValue.trim(),
      onRemove: handleClearSearch,
    })
  }

  filters.forEach((f, idx) => {
    const def = f.defaultValue !== undefined ? f.defaultValue : 'ALL'
    const isActive =
      f.value !== undefined &&
      f.value !== null &&
      f.value !== '' &&
      String(f.value) !== String(def)

    if (isActive) {
      const matched = (f.options || []).find((opt) => String(opt.value) === String(f.value))
      derivedChips.push({
        key: f.id || f.key || `filter-${idx}`,
        label: f.label || 'Lọc',
        valueLabel: matched ? matched.label : String(f.value),
        onRemove: () => f.onChange?.(def),
      })
    }
  })

  extraChips.forEach((chip) => {
    if (chip && chip.valueLabel) {
      derivedChips.push(chip)
    }
  })

  const anyFilterActive = hasActiveFilters || derivedChips.length > 0

  return (
    <div className={`admin-filter-card ${className}`} style={style}>
      <div className="admin-filter-toolbar-row">
        {/* ── SEARCH BAR (Left) ── */}
        <div className="admin-filter-search-row">
          <span className="admin-filter-search-icon" aria-hidden="true">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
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
            aria-label={searchPlaceholder}
          />

          {isSearchActive && (
            <button
              type="button"
              className="admin-filter-search-clear"
              onClick={handleClearSearch}
              title="Xóa tìm kiếm"
              aria-label="Xóa tìm kiếm"
            >
              ✕
            </button>
          )}
        </div>

        {/* ── DROPDOWN FILTERS & CONTROLS (Middle) ── */}
        <div className="admin-filter-pills-group">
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

          {children}

          {advancedContent && (
            <div className="admin-filter-adv-wrap" ref={advRef}>
              <button
                type="button"
                className={`admin-filter-adv-btn ${advancedOpen || advancedCount > 0 ? 'active' : ''}`}
                onClick={() => setAdvancedOpen((prev) => !prev)}
                aria-expanded={advancedOpen}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
                </svg>
                <span>{advancedLabel}</span>
                {advancedCount > 0 && (
                  <span className="admin-filter-adv-badge">{advancedCount}</span>
                )}
              </button>

              {advancedOpen && (
                <div className="admin-filter-adv-popover">
                  <div className="admin-filter-adv-body">{advancedContent}</div>
                  <div className="admin-filter-adv-footer">
                    {onReset && (
                      <button
                        type="button"
                        className="admin-filter-adv-reset"
                        onClick={() => {
                          onReset()
                          setAdvancedOpen(false)
                        }}
                      >
                        Đặt lại
                      </button>
                    )}
                    <button
                      type="button"
                      className="admin-filter-adv-apply"
                      onClick={() => setAdvancedOpen(false)}
                    >
                      Áp dụng
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {anyFilterActive && onReset && derivedChips.length === 0 && (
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

        {/* ── RESULT COUNT & RIGHT SLOT (Right) ── */}
        {(extraRight || totalResults !== undefined) && (
          <div className="admin-filter-right-group">
            {totalResults !== undefined && (
              <span className="admin-filter-count-badge">
                <strong>{totalResults}</strong> kết quả
              </span>
            )}
            {extraRight}
          </div>
        )}
      </div>

      {/* ── ACTIVE FILTER CHIPS ── */}
      <ActiveFilterChips
        chips={derivedChips}
        onReset={anyFilterActive ? onReset : undefined}
        resetLabel={resetLabel}
      />
    </div>
  )
}

AdminFilterCard.Pill = FilterDropdownPill
AdminFilterCard.DateRange = FilterDateRangePill
AdminFilterCard.Segmented = FilterSegmentedPill
AdminFilterCard.ActiveChips = ActiveFilterChips
