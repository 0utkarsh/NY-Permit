export function fieldId(name: string): string {
  return `field-${name.replaceAll('.', '-')}`
}

export function focusField(name: string): void {
  document.getElementById(fieldId(name))?.focus()
}
