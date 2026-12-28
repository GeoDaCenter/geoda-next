// Only the unchorded platform modifier reserves a drag. A click still toggles.
type Keys = Pick<MouseEvent, 'altKey' | 'shiftKey' | 'metaKey' | 'ctrlKey'>;

export function panShortcut(platform: string){
  const mac=/^(Mac|iPhone|iPad|iPod)/i.test(platform);
  return {
    tip:mac?'Command + drag to pan':'Ctrl + drag to pan',
    matches:(e: Keys)=>!e.altKey&&!e.shiftKey&&(mac?e.metaKey&&!e.ctrlKey:e.ctrlKey&&!e.metaKey)
  };
}

const browser = globalThis.navigator as (Navigator & {userAgentData?: {platform?: string}}) | undefined;
export const mapPan = panShortcut(browser?.userAgentData?.platform ?? browser?.platform ?? '');
