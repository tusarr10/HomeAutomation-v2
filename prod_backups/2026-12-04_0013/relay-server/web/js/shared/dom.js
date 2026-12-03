/**
 * Shared DOM Query & Manipulation Utilities
 */
export const $ = (selector) => document.querySelector(selector);
export const $$ = (selector) => Array.from(document.querySelectorAll(selector));

export function setElementText(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

export function setElementHtml(id, html) {
  const el = document.getElementById(id);
  if (el) el.innerHTML = html;
}

export function setElementDisplay(id, display) {
  const el = document.getElementById(id);
  if (el) el.style.display = display;
}
