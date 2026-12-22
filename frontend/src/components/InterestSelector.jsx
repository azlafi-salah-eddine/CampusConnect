import Icon from './Icons'

export default function InterestSelector({ options = [], selected = [], onToggle, disabled = false }) {
  const chosen = new Set(selected)

  return (
    <div className="interest-grid" role="group" aria-label="Centres d’intérêt">
      {options.map((option) => {
        const active = chosen.has(option.value)
        return (
          <button
            key={option.value}
            type="button"
            className={`interest-option ${active ? 'is-selected' : ''}`.trim()}
            aria-pressed={active}
            disabled={disabled}
            onClick={() => onToggle?.(option.value)}
          >
            <span className="interest-option__check" aria-hidden="true">
              {active ? <Icon name="check" size={14} strokeWidth={2.4} /> : null}
            </span>
            <span>{option.label}</span>
          </button>
        )
      })}
    </div>
  )
}
