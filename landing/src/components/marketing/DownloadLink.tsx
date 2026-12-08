import { GITHUB_RELEASES_URL, useDownloads } from '@/hooks/usePlatform'
import { trackDownloadClick } from '@/services/landingAnalytics'

export function DownloadLink({ className = '', source, compact = false }: {
  className?: string
  source: string
  compact?: boolean
}) {
  const { platform, primaryDownload } = useDownloads()
  const label = primaryDownload ? 'Download for ' + primaryDownload.label
    : platform.os === 'mobile' ? 'View desktop downloads'
    : platform.os === 'mac' ? 'Choose your Mac version' : 'Choose a desktop version'

  if (!primaryDownload) return <a className={className} href="/#download">{label}</a>

  return <a className={className} href={primaryDownload.downloadUrl}
    onClick={() => trackDownloadClick(primaryDownload, source, label)}>
    {compact ? 'Download' : label}
  </a>
}

export function DownloadChoices() {
  const { platform, primaryDownload, downloads, isLoading } = useDownloads()
  return <div>
    {primaryDownload && <>
      <p>Detected: {primaryDownload.platform.os === 'mac' ? 'macOS' : 'Windows'}. Recommended: {primaryDownload.label}.</p>
      <a className="cta primary" href={primaryDownload.downloadUrl}
        onClick={() => trackDownloadClick(primaryDownload, 'cta_primary', primaryDownload.label)}>Download for {primaryDownload.label}</a>
    </>}
    {platform.os === 'mobile' && <p>Open this page on your Mac or Windows computer to install.</p>}
    {platform.os === 'mac' && !primaryDownload && <p>Detected: macOS. Check Apple menu → About This Mac for your Chip or Processor.</p>}
    {downloads.length > 0 && <div className="versions flex flex-wrap justify-center gap-4">
      {downloads.map(download => <a key={download.fileName} href={download.downloadUrl}
        onClick={() => trackDownloadClick(download, 'manual_download', download.label)}>{download.label}</a>)}
    </div>}
    <a href={GITHUB_RELEASES_URL}>View official releases</a>
    {isLoading && <p>Loading installer choices…</p>}
  </div>
}
