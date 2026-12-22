import './style.css'
import { Game } from './game/Game.js'

const appRoot = document.querySelector('#app')
if (appRoot) {
  window.__fruitMergeGame = new Game(appRoot)
}
