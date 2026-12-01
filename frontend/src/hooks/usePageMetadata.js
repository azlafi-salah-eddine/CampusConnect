import { useEffect } from 'react'

export default function usePageMetadata(title, description) {
  useEffect(() => {
    const originalTitle = document.title
    const tag = document.querySelector('meta[name="description"]')
    const originalDescription = tag?.content
    document.title = title
    if (tag && description) tag.content = description
    return () => {
      document.title = originalTitle
      if (tag) tag.content = originalDescription
    }
  }, [title, description])
}
