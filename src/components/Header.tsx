import { useEffect, useState } from 'react';
import { canShareFiles, copyImage, downloadImage, resetEverything, shareImage, shareLink } from '../lib/actions';
import { useDesign } from '../store';
import { IconCollage, IconCopy, IconDownload, IconLink, IconReset, IconShare } from './icons';
import { Logo } from './Logo';

export function Header() {
  const exportType = useDesign((s) => s.exportType);
  const set = useDesign((s) => s.set);
  const [canShare, setCanShare] = useState(false);
  useEffect(() => setCanShare(!!canShareFiles()), []);

  return (
    <header className="topbar">
      <button type="button" className="brand" onClick={resetEverything} title="Start fresh (resets everything)">
        <Logo height={30} className="logo-full" />
        <Logo height={30} wordmark={false} className="logo-mark" />
        <span className="tagline">thought → image</span>
      </button>

      <a className="btn nav-collage" href="/collage" title="Open the collage maker">
        <IconCollage />
        <span>Collage maker</span>
      </a>

      <div className="topbar-actions">
        <button type="button" className="btn ghost" onClick={resetEverything} title="Reset all settings and text">
          <IconReset />
          <span>Reset</span>
        </button>
        <button type="button" className="btn ghost hide-sm" onClick={copyImage} title="Copy PNG to clipboard">
          <IconCopy />
          <span>Copy</span>
        </button>
        <button type="button" className="btn ghost" onClick={shareLink} title="Copy a link that opens this design (with a rich preview when shared)">
          <IconLink />
          <span>Link</span>
        </button>
        {canShare && (
          <button type="button" className="btn ghost" onClick={shareImage} title="Share image">
            <IconShare />
            <span>Share</span>
          </button>
        )}
        <div className="save-group">
          <select
            aria-label="File type"
            value={exportType}
            onChange={(e) => set({ exportType: e.target.value as typeof exportType })}
          >
            <option value="png">PNG</option>
            <option value="jpeg">JPG</option>
          </select>
          <button type="button" className="btn primary" onClick={downloadImage} title="Download (Ctrl/Cmd + S)">
            <IconDownload />
            <span>Save</span>
          </button>
        </div>
      </div>
    </header>
  );
}
