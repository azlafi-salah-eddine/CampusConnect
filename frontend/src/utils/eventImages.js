export const MAX_EVENT_IMAGES = 6
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024
export const MAX_UPLOAD_BYTES = 6 * 1024 * 1024

export function validateEventImages(files, retained = 0) {
  if (files.length + retained > MAX_EVENT_IMAGES) return 'Un événement peut contenir au maximum 6 images.'
  if (files.some((file) => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || !/\.(jpe?g|png|webp)$/i.test(file.name))) {
    return 'Sélectionnez uniquement des images JPG, PNG ou WEBP.'
  }
  if (files.some((file) => file.size > MAX_IMAGE_BYTES)) return 'Chaque image doit peser au maximum 2 Mo.'
  if (files.reduce((sum, file) => sum + file.size, 0) > MAX_UPLOAD_BYTES) return 'La taille totale des images envoyées ne doit pas dépasser 6 Mo.'
  return ''
}

export function eventFormData(payload, files = [], removed = []) {
  const data = new FormData()
  Object.entries(payload).forEach(([key, value]) => data.append(key, value ?? ''))
  files.forEach((file) => data.append('images[]', file))
  removed.forEach((id) => data.append('remove_images[]', id))
  return data
}
