import { useState } from 'react'

export default function EventImages({ event, compact = false }) {
  const [selected, setSelected] = useState(null)
  const images = event.images || []
  const image = images.find((item) => item.id === selected) || images[0]
  if (!image) return null
  if (compact) return <div className="event-cover">
    <img src={image.url} alt={'Illustration de ' + event.titre} loading="lazy" />
    {images.length > 1 && <span className="event-cover__count">{images.length} images</span>}
  </div>
  return <section className="event-gallery" aria-label={'Images de ' + event.titre}>
    <a href={image.url} target="_blank" rel="noopener noreferrer" className="event-gallery__main" aria-label="Ouvrir l’image en grand dans un nouvel onglet">
      <img src={image.url} alt={event.titre + ' — image ' + (images.indexOf(image) + 1)} />
    </a>
    {images.length > 1 && <div className="event-gallery__thumbnails" role="group" aria-label="Choisir une image">
      {images.map((item, index) => <button key={item.id} type="button" aria-label={'Afficher l’image ' + (index + 1)}
        aria-pressed={item.id === image.id} onClick={() => setSelected(item.id)}>
        <img src={item.url} alt="" loading="lazy" />
      </button>)}
    </div>}
  </section>
}
