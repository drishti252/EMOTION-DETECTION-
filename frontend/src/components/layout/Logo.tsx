import { PROJECT } from '../../data/project'

export function LogoMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#1A3263" />
      <circle cx="16" cy="16" r="9" fill="none" stroke="#8FB4F5" strokeWidth="2.2" />
      <circle cx="12.8" cy="14" r="1.4" fill="#fff" />
      <circle cx="19.2" cy="14" r="1.4" fill="#fff" />
      <path d="M12 18.4c1.1 1.6 2.4 2.3 4 2.3s2.9-.7 4-2.3" fill="none" stroke="#E8763A" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className="flex flex-col leading-tight">
        <span className="text-base font-bold tracking-tight text-white">{PROJECT.shortName}</span>
        <span className="hidden text-[11px] font-medium text-brand-300 sm:block">Multimodal Emotion Detection</span>
      </span>
    </span>
  )
}
