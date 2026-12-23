/** The line under the overall score on the card. A slow save of the last player must not write on the next player's card: only the newest writer counts. */
export function createCardLine(): { begin(): (line: string) => void; text(): string } {
  let current = ''
  let latest = 0
  return {
    begin() {
      const mine = ++latest
      return line => {
        if (mine === latest) current = line
      }
    },
    text: () => current,
  }
}
