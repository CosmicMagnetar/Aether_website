// Bottom-of-screen dialogue box with a typewriter effect, for villagers.
let box, nameEl, textEl, hintEl, lines = [], index = 0, typing = null, onClose = null
export const isDialogueOpen = () => box?.classList.contains('visible')

function ensure() {
  if (box) return
  box = document.getElementById('dialogue')
  nameEl = box.querySelector('.who')
  textEl = box.querySelector('.line')
  hintEl = box.querySelector('.next')
  box.addEventListener('click', () => advance())
}

function type(text) {
  clearInterval(typing)
  textEl.textContent = ''
  let i = 0
  typing = setInterval(() => {
    textEl.textContent = text.slice(0, ++i)
    if (i >= text.length) { clearInterval(typing); typing = null }
  }, 18)
}

export function openDialogue(name, role, dialogLines, closed) {
  ensure()
  lines = dialogLines?.length ? dialogLines : ['Hello, adventurer!']
  index = 0
  onClose = closed
  nameEl.textContent = role ? `${name} · ${role}` : name
  box.classList.add('visible')
  type(lines[0])
  hintEl.textContent = lines.length > 1 ? 'E / click: next' : 'E / click: close'
}

export function advance() {
  if (!isDialogueOpen()) return
  if (typing) { clearInterval(typing); typing = null; textEl.textContent = lines[index]; return }
  index++
  if (index >= lines.length) return closeDialogue()
  type(lines[index])
  hintEl.textContent = index === lines.length - 1 ? 'E / click: close' : 'E / click: next'
}

export function closeDialogue() {
  ensure()
  clearInterval(typing); typing = null
  box.classList.remove('visible')
  onClose?.(); onClose = null
}
