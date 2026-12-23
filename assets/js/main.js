import { Entrance } from './entrance.js?v=e5bab616';
import { Message } from './message.js?v=e5bab616';
import { waitForPicture } from './picture.js?v=e5bab616';
import { Place } from './place.js?v=e5bab616';
import { ROOM_ADDRESS, Room } from './room.js?v=e5bab616';

const texts = JSON.parse(document.getElementById('texts').textContent);
const stage = document.getElementById('stage');
const view = document.getElementById('view');
const light = document.getElementById('light');
const otherLanguage = document.getElementById('other-language');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const entrance = new Entrance({ texts: texts.entrance, calm, onEnter: openDoor });
const places = {
  [ROOM_ADDRESS]: new Room({ texts: texts.room, stage, calm }),
  '#message': new Message({ element: document.getElementById('message'), texts: texts.message }),
  '#sent': new Place(document.getElementById('sent')),
  '#lab': new Place(document.getElementById('lab')),
  '#wrong-door': new Place(document.getElementById('wrong-door')),
  '#privacy': new Place(document.getElementById('privacy')),
};
let shownPlace = null;
let isDoorOpening = false;

const currentPlace = () => places[location.hash] ?? entrance;

/** Goes in once the picture of the lit room is there to show. */
async function openDoor() {
  if (isDoorOpening) return;
  isDoorOpening = true;
  if (!light.complete) entrance.say(texts.entrance.turningOn);
  await waitForPicture(light);
  if (isDoorOpening) location.hash = ROOM_ADDRESS;
}

function render() {
  const place = currentPlace();
  const isLit = place !== entrance;
  stage.classList.toggle('is-lit', isLit);
  view.alt = isLit ? texts.room.room : texts.entrance.room;
  // Changing the language does not send the visitor back to the door.
  otherLanguage.hash = location.hash;
  const isReturn = shownPlace !== null;
  shownPlace?.hide();
  shownPlace = place;
  place.show({ isGuest: isDoorOpening, isReturn });
  isDoorOpening = false;
}

addEventListener('hashchange', render);
addEventListener('keydown', (event) => {
  const isWriting = event.target.tagName === 'TEXTAREA';
  // Holding Enter counts once, except to leave blank lines: the CV is not downloaded over and over.
  if (event.key === 'Enter' && event.repeat && !isWriting) event.preventDefault();
  else currentPlace().onKey(event);
});
for (const link of document.querySelectorAll('a[download]')) {
  link.addEventListener('click', () => currentPlace().say(texts.cv.downloaded));
}
render();
