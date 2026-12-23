/** True on phones and tablets (the main pointer is a finger): the screen then says TAP and offers no keys. */
export const TOUCH = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches

/** A hand-held screen: too small to scan its own QR code. A booth touchscreen is not one. */
export const isPhone = () => TOUCH && Math.min(innerWidth, innerHeight) < 600

export const say = (s: string, touch = TOUCH) => (touch ? s.replace(/\b(CLICK|PRESS)\b/g, 'TAP') : s)
