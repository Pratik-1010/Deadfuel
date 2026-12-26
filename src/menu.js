import { paints } from './vehicle/finishes.js'

function setupGarage(setPaint) {
  const choices = document.querySelector('#paints')
  const stripes = document.querySelector('#stripes')
  let saved
  try {
    saved = JSON.parse(localStorage.getItem('deadfuel.paint'))
  } catch { /* Use the factory finish if storage is unavailable. */ }
  let index = Math.max(0, paints.findIndex(p => p.name === saved?.name))
  stripes.checked = saved?.stripes !== false
  setPaint(index, stripes.checked)

  function save() {
    setPaint(index, stripes.checked)
    try {
      localStorage.setItem('deadfuel.paint', JSON.stringify({ name: paints[index].name, stripes: stripes.checked }))
    } catch { /* Keep the selection for this session. */ }
  }
  paints.forEach(({ name, body, accent }, i) => {
    const label = document.createElement('label')
    const radio = document.createElement('input')
    radio.type = 'radio'
    radio.name = 'paint'
    radio.value = i
    radio.checked = i === index
    radio.onchange = () => {
      index = i
      save()
    }
    label.style.setProperty('--paint', body)
    label.style.setProperty('--accent', accent)
    label.append(radio, name)
    choices.append(label)
  })
  stripes.onchange = save
}

export function createMenu(setPaint) {
  const menu = document.querySelector('#menu')
  const hud = document.querySelector('#hud')
  const home = document.querySelector('#home')
  const customize = document.querySelector('#customize')
  const garage = document.querySelector('#garage')
  const race = document.querySelector('#race')
  const back = document.querySelector('#back')
  let started = false
  setupGarage(setPaint)

  function open() {
    hud.hidden = true
    menu.showModal()
    race.focus()
  }
  race.onclick = () => {
    started = true
    menu.close()
    hud.hidden = false
    race.textContent = 'Resume'
  }
  garage.onclick = () => {
    home.hidden = true
    customize.hidden = false
    customize.querySelector('input:checked').focus()
  }
  back.onclick = () => {
    customize.hidden = true
    home.hidden = false
    garage.focus()
  }
  menu.oncancel = event => {
    event.preventDefault()
    if (!customize.hidden) back.click()
    else if (started) race.click()
  }
  open()
  return { open, get paused() { return menu.open }, get started() { return started } }
}
