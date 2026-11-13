export default function Card({ children, className = '', padded = false, as: Tag = 'section', ...props }) {
  const classes = ['card', padded ? 'card--padded' : '', className].filter(Boolean).join(' ')

  return (
    <Tag className={classes} {...props}>
      {children}
    </Tag>
  )
}
