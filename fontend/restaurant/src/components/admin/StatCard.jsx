import '../../styles/components/StatCard.css'

export function StatGrid({ columns = 4, children, className = '', style = {} }) {
  return (
    <div
      className={`lotus-stat-grid lotus-stat-grid--cols-${columns} ${className}`}
      style={style}
    >
      {children}
    </div>
  )
}

function StatCard({
  title,
  value,
  description,
  subtitle,
  icon,
  iconColor,
  iconBackground,
  variant = 'green',
  trend,
  badge,
  active = false,
  onClick,
  tooltip,
  className = '',
}) {
  const desc = description ?? subtitle
  const badgeText = badge ?? trend
  const isClickable = typeof onClick === 'function'

  const iconStyle = {}
  if (iconColor) iconStyle.color = iconColor
  if (iconBackground) iconStyle.backgroundColor = iconBackground

  return (
    <article
      className={[
        'lotus-stat-card',
        `lotus-stat-card--${variant}`,
        isClickable ? 'lotus-stat-card--clickable' : '',
        active ? 'lotus-stat-card--active' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      onClick={onClick}
      title={tooltip}
      role={isClickable ? 'button' : undefined}
      tabIndex={isClickable ? 0 : undefined}
      onKeyDown={
        isClickable
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onClick(e)
              }
            }
          : undefined
      }
    >
      <div className="lotus-stat-card__header">
        <div className="lotus-stat-card__title-wrap">
          <span className="lotus-stat-card__title">{title}</span>
        </div>
        {icon && (
          <div className="lotus-stat-card__icon" style={iconStyle} aria-hidden="true">
            {icon}
          </div>
        )}
      </div>

      <div className="lotus-stat-card__value-row">
        <div className="lotus-stat-card__value">{value}</div>
        {badgeText && <span className="lotus-stat-card__badge">{badgeText}</span>}
      </div>

      {desc && <p className="lotus-stat-card__desc">{desc}</p>}
    </article>
  )
}

export default StatCard
