export const languages={
  en:'English', zh:'简体中文', es:'Español', fr:'Français', ru:'Русский', pt:'Português',
};
export type Language=keyof typeof languages;
export const languageKey='geoda-next.language';

export function isLanguage(code:unknown):code is Language{
  return typeof code==='string'&&Object.hasOwn(languages,code);
}

export function resolveLanguage(preference:string|null|undefined,system:string):Language{
  const code=(preference||system).split(/[-_]/,1)[0]?.toLowerCase();
  return isLanguage(code)?code:'en';
}
