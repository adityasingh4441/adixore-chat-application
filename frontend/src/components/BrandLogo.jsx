import { useId } from 'react'
import chatLogo from '../assets/chat-logo.jpg'

export default function BrandLogo({ className, label }) {
  const filterId = `logo-background-${useId().replaceAll(':', '')}`

  return (
    <svg
      className={className}
      viewBox="0 0 370 370"
      role={label ? 'img' : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
    >
      <defs>
        <filter id={filterId} colorInterpolationFilters="sRGB">
          <feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 -1 -1 -1 0 3" />
        </filter>
      </defs>
      <image href={chatLogo} width="370" height="370" filter={`url(#${filterId})`} />
    </svg>
  )
}
