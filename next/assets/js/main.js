import { Entrance } from './entrance.js';
import { waitForPicture } from './picture.js';
import { Room } from './room.js';

const ROOM_ADDRESS = '#room';

const texts = JSON.parse(document.getElementById('texts').textContent);
const stage = document.getElementById('stage');
const view = document.getElementById('view');
const light = document.getElementById('light');
const otherLanguage = document.getElementById('other-language');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const entrance = new Entrance({ texts: texts.entrance, calm, onEnter: openDoor });
const room = new Room({ texts: texts.room, stage });
let isDoorOpening = false;

const isInRoom = () => location.hash === ROOM_ADDRESS;
const currentPlace = () => (isInRoom() ? room : entrance);

/** Goes in once the picture of the lit room is there to show. */
async function openDoor() {
  if (isDoorOpening) return;
  isDoorOpening = true;
  if (!light.complete) entrance.say(texts.entrance.turningOn);
  await waitForPicture(light);
  if (isDoorOpening) location.hash = ROOM_ADDRESS;
}

function render() {
  stage.classList.toggle('is-lit', isInRoom());
  view.alt = isInRoom() ? texts.room.room : texts.entrance.room;
  // Changing the language does not send the visitor back to the door.
  otherLanguage.hash = location.hash;
  if (isInRoom()) {
    entrance.hide();
    room.show(isDoorOpening);
  } else {
    room.hide();
    entrance.show();
  }
  isDoorOpening = false;
}

addEventListener('hashchange', render);
addEventListener('keydown', (event) => {
  // Holding Enter counts once: the CV is not downloaded over and over.
  if (event.key === 'Enter' && event.repeat) event.preventDefault();
  else currentPlace().onKey(event);
});
for (const link of document.querySelectorAll('a[download]')) {
  link.addEventListener('click', () => currentPlace().say(texts.cv.downloaded));
}
render();
