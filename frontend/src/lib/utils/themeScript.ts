// @path frontend/src/lib/utils/themeScript.ts
// @owner frontend
// @responsibility Aplica o modo claro ou noturno escolhido antes de a página aparecer

export const KEY = 'tema';
export const DARK = '(prefers-color-scheme: dark)';

/** Roda antes do primeiro desenho da página, para ela não piscar no modo errado. */
export const THEME_SCRIPT = `try{var t=localStorage.getItem('${KEY}')}catch(e){}
document.documentElement.classList.toggle('dark',t==='dark'||(t!=='light'&&matchMedia('${DARK}').matches))`;
