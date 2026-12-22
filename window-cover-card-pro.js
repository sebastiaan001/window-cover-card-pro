/*!
 * Window Cover Card Pro (version: see CARD_VERSION below)
 * Home Assistant card for top-down/bottom-up (TDBU) blinds, made for MotionBlinds.
 * https://github.com/sebastiaan001/window-cover-card-pro  ·  Apache License 2.0
 * Based on TDBU Blind Card by WackeySSL: https://github.com/WackeySSL/tdbu_blind_card
 *
 * One window per room: drag the rails of the big "Both" window to move both blinds together,
 * or the small Left/Right windows to move one blind. Buttons always act on the whole room.
 * An open door only blocks the bottom rail from going DOWN, and only on the door's side.
 *
 * Inside the card, and in button positions, rails use this scale:
 *   top rail    = 0 when the rail is at the top of the window
 *   bottom rail = 100 - position of bottom entity (bottom position 100 = rail at the top)
 * MotionBlinds counts both rails from the bottom of the window (top entity 100 = rail at the top), so
 * `invert_top` is on by default and the card converts top positions on the way in and on the way out.
 * For blinds whose top entity reports 0 at the top, such as Hunter Douglas PowerView, set
 * `invert_top: false` for the whole card or per room.
 */
// @ts-check

const CARD_VERSION = "2.0.7";
const GAP = 8;               // minimum distance between the two rails, in % of the window
const PENDING_MS = 90000;    // keep showing a position we sent until the blind reports it
const KEY_MS = 600;          // send the arrow keys' position this long after the last press
const MOVING_MS = 120000;    // "Moving…" only while the blind has sent an update this recently
// ---------- Types (checked by `npm run typecheck`; plain comments to the browser) ----------
/**
 * One room as written in the card's YAML (`rooms:`). Look options (colours, shape, wall…) may also be set here.
 * @typedef {Object<string, any> & {
 *   name?: string, icon?: string, floor?: string, floor_icon?: string,
 *   top?: string, bottom?: string, left_top?: string, left_bottom?: string, right_top?: string, right_bottom?: string,
 *   left_name?: string, right_name?: string, tilt?: string,
 *   door?: string, door_side?: "left"|"right"|"both", battery?: string|string[], facing?: number|string,
 *   blind_type?: string, buttons?: ButtonConfig[]
 * }} RoomConfig
 */
/**
 * The card's YAML.
 * @typedef {Object<string, any> & { rooms: RoomConfig[], title?: string, all_up?: string, all_down?: string, weather?: string }} CardConfig
 */
/** A button: a script, scene or entity to run, fixed positions, a tilt, or stop.
 * @typedef {{ name?: string, icon?: string, script?: string, scene?: string, entity?: string,
 *   position?: { top?: number, bottom?: number }, tilt?: number, action?: string, door_check?: boolean, data?: Object<string, any> }} ButtonConfig */
/** Where the rails are, in % from the top of the window: t = top rail, b = bottom rail. @typedef {{ t: number, b: number }} Pos */
/** One blind in a window: its entities. @typedef {{ name?: string, top?: string, bottom?: string, tiltish?: boolean, awning?: boolean }} Pane */
/**
 * A room as the card works with it, built from a RoomConfig in setConfig.
 * @typedef {{ id: string, cfg: RoomConfig, split: boolean, topOnly: boolean, curtain: boolean, tiltish: boolean,
 *   tiltStatic: boolean, awning: boolean, facing: number|null, batteries: string[], curtainOpen: "center"|"left"|"right",
 *   label: string, panes: Pane[], both: Pane, doorPanes: number[], buttons: ButtonConfig[], baseButtons: ButtonConfig[],
 *   floor: string }} Room
 */

// invert_top is on unless the card sets it to false (MotionBlinds counts the top rail from the bottom).
const invertTopDefault = c => c.invert_top !== undefined ? !!c.invert_top : true;

const CARD_STRINGS = {
  en: {
    extendBtn: "Extend", retractBtn: "Retract", isExtended: "Extended", isRetracted: "Retracted", extendedPct: p => `Extended ${p}%`, batteryLow: "Battery low", sunOn: "Sun",
    tiltIgnored: "Tilt entity not used: this type of blind doesn't tilt",
    slatsOpen: "Slats open", slatsClosed: "Slats closed", slatsPct: p => `Slats ${p}% open`,
    curtain: "Curtain",
    tilt: "Tilt",
    openBtn: "Open", closeBtn: "Close", isOpen: "Open", isClosed: "Closed",
    house: "Whole house", allUp: "All up", allDown: "All down", more: "More",
    roomsDown: (n, t) => `${n} of ${t} rooms down`, doorOpenList: l => `door open: ${l}`,
    doorOpen: "Door open", doorBlocked: "The door is open, so the blind won't go down",
    doorUnknown: "Door sensor unreachable", doorUnknownBlocked: "The door sensor can't be reached, so the blind won't go down",
    confirmAllDown: l => `Door open: ${l}. Tap again to lower everything anyway`, allDownDoor: l => `All blinds are going down, door open: ${l}`, allGoingUp: "All blinds are going up",
    allGoingDown: "All blinds are going down", started: n => `${n} started`,
    both: "Both", left: "Left", right: "Right", topRail: "Top rail", bottomRail: "Bottom rail",
    covered: p => `${p}% covered`, down: "Down", up: "Up", stop: "Stop", isDown: "Down", isUp: "Up", differ: "Left and right are different",
    moving: "Moving…", unknown: "Position unknown", missing: e => `Entity not found: ${e}`,
  },
  da: {
    extendBtn: "Rul ud", retractBtn: "Rul ind", isExtended: "Rullet ud", isRetracted: "Rullet ind", extendedPct: p => `Rullet ${p} % ud`, batteryLow: "Lavt batteri", sunOn: "Sol",
    tiltIgnored: "Vippe-entitet bruges ikke: denne gardintype vipper ikke",
    slatsOpen: "Lameller åbne", slatsClosed: "Lameller lukkede", slatsPct: p => `Lameller ${p} % åbne`,
    curtain: "Gardin",
    tilt: "Vipning",
    openBtn: "Åbn", closeBtn: "Luk", isOpen: "Åben", isClosed: "Lukket",
    house: "Hele huset", allUp: "Alle op", allDown: "Alle ned", more: "Mere",
    roomsDown: (n, t) => `${n} af ${t} rum nede`, doorOpenList: l => `dør åben: ${l}`,
    doorOpen: "Dør åben", doorBlocked: "Døren står åben, så gardinet kører ikke ned",
    doorUnknown: "Dørsensor utilgængelig", doorUnknownBlocked: "Dørsensoren kan ikke nås, så gardinet kører ikke ned",
    confirmAllDown: l => `Dør åben: ${l}. Tryk igen for at køre alt ned alligevel`, allDownDoor: l => `Alle gardiner kører ned, dør åben: ${l}`, allGoingUp: "Alle gardiner kører op",
    allGoingDown: "Alle gardiner kører ned", started: n => `${n} er sat i gang`,
    both: "Begge", left: "Venstre", right: "Højre", topRail: "Øverste skinne", bottomRail: "Nederste skinne",
    covered: p => `${p} % dækket`, down: "Ned", up: "Op", stop: "Stop", isDown: "Nede", isUp: "Oppe", differ: "Venstre og højre står forskelligt",
    moving: "Kører…", unknown: "Position ukendt", missing: e => `Entitet findes ikke: ${e}`,
  },
  nl: {
    extendBtn: "Uitrollen", retractBtn: "Inrollen", isExtended: "Uitgerold", isRetracted: "Ingerold", extendedPct: p => `${p}% uitgerold`, batteryLow: "Batterij bijna leeg", sunOn: "Zon",
    tiltIgnored: "Kantel-entiteit wordt niet gebruikt: deze soort kantelt niet",
    slatsOpen: "Lamellen open", slatsClosed: "Lamellen dicht", slatsPct: p => `Lamellen ${p}% open`,
    curtain: "Gordijn",
    tilt: "Kanteling",
    openBtn: "Open", closeBtn: "Dicht", isOpen: "Open", isClosed: "Dicht",
    house: "Hele huis", allUp: "Alles omhoog", allDown: "Alles omlaag", more: "Meer",
    roomsDown: (n, t) => `${n} van ${t} kamers dicht`, doorOpenList: l => `deur open: ${l}`,
    doorOpen: "Deur open", doorBlocked: "De deur staat open, dus het gordijn gaat niet omlaag",
    doorUnknown: "Deursensor onbereikbaar", doorUnknownBlocked: "De deursensor is niet bereikbaar, dus het gordijn gaat niet omlaag",
    confirmAllDown: l => `Deur open: ${l}. Tik nog eens om toch alles te laten zakken`, allDownDoor: l => `Alles gaat omlaag, deur open: ${l}`, allGoingUp: "Alle gordijnen gaan omhoog",
    allGoingDown: "Alle gordijnen gaan omlaag", started: n => `${n} gestart`,
    both: "Beide", left: "Links", right: "Rechts", topRail: "Bovenrail", bottomRail: "Onderrail",
    covered: p => `${p}% bedekt`, down: "Omlaag", up: "Omhoog", stop: "Stop", isDown: "Dicht", isUp: "Open", differ: "Links en rechts staan verschillend",
    moving: "Beweegt…", unknown: "Positie onbekend", missing: e => `Entiteit niet gevonden: ${e}`,
  },
  de: {
    extendBtn: "Ausfahren", retractBtn: "Einfahren", isExtended: "Ausgefahren", isRetracted: "Eingefahren", extendedPct: p => `${p} % ausgefahren`, batteryLow: "Batterie schwach", sunOn: "Sonne",
    tiltIgnored: "Kipp-Entität wird nicht verwendet: diese Art kippt nicht",
    slatsOpen: "Lamellen offen", slatsClosed: "Lamellen geschlossen", slatsPct: p => `Lamellen ${p} % offen`,
    curtain: "Vorhang",
    tilt: "Neigung",
    openBtn: "Öffnen", closeBtn: "Schließen", isOpen: "Offen", isClosed: "Geschlossen",
    house: "Ganzes Haus", allUp: "Alle hoch", allDown: "Alle runter", more: "Mehr",
    roomsDown: (n, t) => `${n} von ${t} Räumen unten`, doorOpenList: l => `Tür offen: ${l}`,
    doorOpen: "Tür offen", doorBlocked: "Die Tür ist offen, daher fährt das Plissee nicht runter",
    doorUnknown: "Türsensor nicht erreichbar", doorUnknownBlocked: "Der Türsensor ist nicht erreichbar, daher fährt das Plissee nicht runter",
    confirmAllDown: l => `Tür offen: ${l}. Nochmals tippen, um trotzdem alles herunterzufahren`, allDownDoor: l => `Alle fahren runter, Tür offen: ${l}`, allGoingUp: "Alle Plissees fahren hoch",
    allGoingDown: "Alle Plissees fahren runter", started: n => `${n} gestartet`,
    both: "Beide", left: "Links", right: "Rechts", topRail: "Obere Schiene", bottomRail: "Untere Schiene",
    covered: p => `${p} % bedeckt`, down: "Runter", up: "Hoch", stop: "Stopp", isDown: "Unten", isUp: "Oben", differ: "Links und rechts stehen unterschiedlich",
    moving: "Fährt…", unknown: "Position unbekannt", missing: e => `Entität nicht gefunden: ${e}`,
  },
  fr: {
    extendBtn: "Déployer", retractBtn: "Replier", isExtended: "Déployé", isRetracted: "Replié", extendedPct: p => `Déployé à ${p} %`, batteryLow: "Batterie faible", sunOn: "Soleil",
    tiltIgnored: "Entité d'inclinaison non utilisée : ce type ne s'incline pas",
    slatsOpen: "Lames ouvertes", slatsClosed: "Lames fermées", slatsPct: p => `Lames ouvertes à ${p} %`,
    curtain: "Rideau",
    tilt: "Inclinaison",
    openBtn: "Ouvrir", closeBtn: "Fermer", isOpen: "Ouvert", isClosed: "Fermé",
    house: "Toute la maison", allUp: "Tout monter", allDown: "Tout descendre", more: "Plus",
    roomsDown: (n, t) => `${n} pièces sur ${t} fermées`, doorOpenList: l => `porte ouverte : ${l}`,
    doorOpen: "Porte ouverte", doorBlocked: "La porte est ouverte, le store ne descendra pas",
    doorUnknown: "Capteur de porte injoignable", doorUnknownBlocked: "Le capteur de porte est injoignable, le store ne descendra pas",
    confirmAllDown: l => `Porte ouverte : ${l}. Touchez encore pour tout descendre quand même`, allDownDoor: l => `Tous les stores descendent, porte ouverte : ${l}`, allGoingUp: "Tous les stores montent",
    allGoingDown: "Tous les stores descendent", started: n => `${n} lancé(s)`,
    both: "Les deux", left: "Gauche", right: "Droite", topRail: "Rail du haut", bottomRail: "Rail du bas",
    covered: p => `${p} % couvert`, down: "Descendre", up: "Monter", stop: "Stop", isDown: "Fermé", isUp: "Ouvert", differ: "Gauche et droite sont différents",
    moving: "En mouvement…", unknown: "Position inconnue", missing: e => `Entité introuvable : ${e}`,
  },
  es: {
    extendBtn: "Extender", retractBtn: "Recoger", isExtended: "Extendido", isRetracted: "Recogido", extendedPct: p => `Extendido ${p} %`, batteryLow: "Batería baja", sunOn: "Sol",
    tiltIgnored: "Entidad de inclinación no usada: este tipo no se inclina",
    slatsOpen: "Lamas abiertas", slatsClosed: "Lamas cerradas", slatsPct: p => `Lamas abiertas al ${p} %`,
    curtain: "Cortina",
    tilt: "Inclinación",
    openBtn: "Abrir", closeBtn: "Cerrar", isOpen: "Abierto", isClosed: "Cerrado",
    house: "Toda la casa", allUp: "Subir todo", allDown: "Bajar todo", more: "Más",
    roomsDown: (n, t) => `${n} de ${t} habitaciones bajadas`, doorOpenList: l => `puerta abierta: ${l}`,
    doorOpen: "Puerta abierta", doorBlocked: "La puerta está abierta, así que el estor no bajará",
    doorUnknown: "Sensor de puerta inaccesible", doorUnknownBlocked: "El sensor de la puerta no responde, así que el estor no bajará",
    confirmAllDown: l => `Puerta abierta: ${l}. Toca otra vez para bajar todo igualmente`, allDownDoor: l => `Todos los estores bajan, puerta abierta: ${l}`, allGoingUp: "Todos los estores suben",
    allGoingDown: "Todos los estores bajan", started: n => `${n} iniciado(s)`,
    both: "Ambos", left: "Izquierda", right: "Derecha", topRail: "Riel superior", bottomRail: "Riel inferior",
    covered: p => `${p} % cubierto`, down: "Bajar", up: "Subir", stop: "Parar", isDown: "Bajado", isUp: "Subido", differ: "Izquierda y derecha son distintos",
    moving: "En movimiento…", unknown: "Posición desconocida", missing: e => `Entidad no encontrada: ${e}`,
  },
  it: {
    extendBtn: "Estendi", retractBtn: "Ritira", isExtended: "Esteso", isRetracted: "Ritirato", extendedPct: p => `Esteso al ${p}%`, batteryLow: "Batteria scarica", sunOn: "Sole",
    tiltIgnored: "Entità di inclinazione non usata: questo tipo non si inclina",
    slatsOpen: "Lamelle aperte", slatsClosed: "Lamelle chiuse", slatsPct: p => `Lamelle aperte al ${p}%`,
    curtain: "Tenda",
    tilt: "Inclinazione",
    openBtn: "Apri", closeBtn: "Chiudi", isOpen: "Aperta", isClosed: "Chiusa",
    house: "Tutta la casa", allUp: "Alza tutto", allDown: "Abbassa tutto", more: "Altro",
    roomsDown: (n, t) => `${n} di ${t} stanze abbassate`, doorOpenList: l => `porta aperta: ${l}`,
    doorOpen: "Porta aperta", doorBlocked: "La porta è aperta, quindi la tenda non scende",
    doorUnknown: "Sensore porta non raggiungibile", doorUnknownBlocked: "Il sensore della porta non è raggiungibile, quindi la tenda non scende",
    confirmAllDown: l => `Porta aperta: ${l}. Tocca di nuovo per abbassare comunque tutto`, allDownDoor: l => `Tutte le tende scendono, porta aperta: ${l}`, allGoingUp: "Tutte le tende salgono",
    allGoingDown: "Tutte le tende scendono", started: n => `${n} avviato/i`,
    both: "Entrambe", left: "Sinistra", right: "Destra", topRail: "Binario superiore", bottomRail: "Binario inferiore",
    covered: p => `${p}% coperto`, down: "Giù", up: "Su", stop: "Stop", isDown: "Abbassata", isUp: "Alzata", differ: "Sinistra e destra sono diverse",
    moving: "In movimento…", unknown: "Posizione sconosciuta", missing: e => `Entità non trovata: ${e}`,
  },
  pl: {
    extendBtn: "Rozwiń", retractBtn: "Zwiń", isExtended: "Rozwinięta", isRetracted: "Zwinięta", extendedPct: p => `Rozwinięta w ${p}%`, batteryLow: "Słaba bateria", sunOn: "Słońce",
    tiltIgnored: "Encja przechylania nie jest używana: ten typ się nie przechyla",
    slatsOpen: "Lamele otwarte", slatsClosed: "Lamele zamknięte", slatsPct: p => `Lamele otwarte w ${p}%`,
    curtain: "Zasłona",
    tilt: "Nachylenie",
    openBtn: "Otwórz", closeBtn: "Zamknij", isOpen: "Otwarta", isClosed: "Zamknięta",
    house: "Cały dom", allUp: "Wszystkie w górę", allDown: "Wszystkie w dół", more: "Więcej",
    roomsDown: (n, t) => `${n} z ${t} pomieszczeń opuszczonych`, doorOpenList: l => `drzwi otwarte: ${l}`,
    doorOpen: "Drzwi otwarte", doorBlocked: "Drzwi są otwarte, więc roleta nie zjedzie w dół",
    doorUnknown: "Czujnik drzwi niedostępny", doorUnknownBlocked: "Czujnik drzwi jest niedostępny, więc roleta nie zjedzie w dół",
    confirmAllDown: l => `Drzwi otwarte: ${l}. Dotknij ponownie, aby mimo to opuścić wszystko`, allDownDoor: l => `Wszystkie rolety zjeżdżają, drzwi otwarte: ${l}`, allGoingUp: "Wszystkie rolety jadą w górę",
    allGoingDown: "Wszystkie rolety jadą w dół", started: n => `Uruchomiono: ${n}`,
    both: "Obie", left: "Lewa", right: "Prawa", topRail: "Górna listwa", bottomRail: "Dolna listwa",
    covered: p => `${p}% zasłonięte`, down: "W dół", up: "W górę", stop: "Stop", isDown: "Opuszczona", isUp: "Podniesiona", differ: "Lewa i prawa są ustawione różnie",
    moving: "W ruchu…", unknown: "Pozycja nieznana", missing: e => `Nie znaleziono encji: ${e}`,
  },
  sv: {
    extendBtn: "Fäll ut", retractBtn: "Fäll in", isExtended: "Utfälld", isRetracted: "Infälld", extendedPct: p => `Utfälld ${p} %`, batteryLow: "Lågt batteri", sunOn: "Sol",
    tiltIgnored: "Lutningsentitet används inte: den här typen lutar inte",
    slatsOpen: "Lameller öppna", slatsClosed: "Lameller stängda", slatsPct: p => `Lameller ${p} % öppna`,
    curtain: "Gardin",
    tilt: "Lutning",
    openBtn: "Öppna", closeBtn: "Stäng", isOpen: "Öppen", isClosed: "Stängd",
    house: "Hela huset", allUp: "Alla upp", allDown: "Alla ner", more: "Mer",
    roomsDown: (n, t) => `${n} av ${t} rum nere`, doorOpenList: l => `dörr öppen: ${l}`,
    doorOpen: "Dörr öppen", doorBlocked: "Dörren är öppen, så gardinen åker inte ner",
    doorUnknown: "Dörrsensor onåbar", doorUnknownBlocked: "Dörrsensorn går inte att nå, så gardinen åker inte ner",
    confirmAllDown: l => `Dörr öppen: ${l}. Tryck igen för att ändå sänka allt`, allDownDoor: l => `Alla gardiner åker ner, dörr öppen: ${l}`, allGoingUp: "Alla gardiner åker upp",
    allGoingDown: "Alla gardiner åker ner", started: n => `${n} startade`,
    both: "Båda", left: "Vänster", right: "Höger", topRail: "Övre skena", bottomRail: "Nedre skena",
    covered: p => `${p} % täckt`, down: "Ner", up: "Upp", stop: "Stopp", isDown: "Nere", isUp: "Uppe", differ: "Vänster och höger står olika",
    moving: "Rör sig…", unknown: "Position okänd", missing: e => `Entiteten hittades inte: ${e}`,
  },
  nb: {
    extendBtn: "Rull ut", retractBtn: "Rull inn", isExtended: "Rullet ut", isRetracted: "Rullet inn", extendedPct: p => `Rullet ${p} % ut`, batteryLow: "Lavt batteri", sunOn: "Sol",
    tiltIgnored: "Vippe-entitet brukes ikke: denne typen vipper ikke",
    slatsOpen: "Lameller åpne", slatsClosed: "Lameller lukket", slatsPct: p => `Lameller ${p} % åpne`,
    curtain: "Gardin",
    tilt: "Vipping",
    openBtn: "Åpne", closeBtn: "Lukk", isOpen: "Åpen", isClosed: "Lukket",
    house: "Hele huset", allUp: "Alle opp", allDown: "Alle ned", more: "Mer",
    roomsDown: (n, t) => `${n} av ${t} rom nede`, doorOpenList: l => `dør åpen: ${l}`,
    doorOpen: "Dør åpen", doorBlocked: "Døren er åpen, så gardinen kjører ikke ned",
    doorUnknown: "Dørsensor utilgjengelig", doorUnknownBlocked: "Dørsensoren kan ikke nås, så gardinen kjører ikke ned",
    confirmAllDown: l => `Dør åpen: ${l}. Trykk igjen for å kjøre alt ned likevel`, allDownDoor: l => `Alle gardiner kjører ned, dør åpen: ${l}`, allGoingUp: "Alle gardiner kjører opp",
    allGoingDown: "Alle gardiner kjører ned", started: n => `${n} startet`,
    both: "Begge", left: "Venstre", right: "Høyre", topRail: "Øvre skinne", bottomRail: "Nedre skinne",
    covered: p => `${p} % dekket`, down: "Ned", up: "Opp", stop: "Stopp", isDown: "Nede", isUp: "Oppe", differ: "Venstre og høyre står forskjellig",
    moving: "Kjører…", unknown: "Posisjon ukjent", missing: e => `Entiteten finnes ikke: ${e}`,
  },
  pt: {
    extendBtn: "Estender", retractBtn: "Recolher", isExtended: "Estendido", isRetracted: "Recolhido", extendedPct: p => `Estendido ${p}%`, batteryLow: "Bateria fraca", sunOn: "Sol",
    tiltIgnored: "Entidade de inclinação não usada: este tipo não inclina",
    slatsOpen: "Lâminas abertas", slatsClosed: "Lâminas fechadas", slatsPct: p => `Lâminas ${p}% abertas`,
    curtain: "Cortina",
    tilt: "Inclinação",
    openBtn: "Abrir", closeBtn: "Fechar", isOpen: "Aberta", isClosed: "Fechada",
    house: "Casa inteira", allUp: "Subir tudo", allDown: "Descer tudo", more: "Mais",
    roomsDown: (n, t) => `${n} de ${t} divisões em baixo`, doorOpenList: l => `porta aberta: ${l}`,
    doorOpen: "Porta aberta", doorBlocked: "A porta está aberta, por isso a persiana não desce",
    doorUnknown: "Sensor da porta inacessível", doorUnknownBlocked: "O sensor da porta não está acessível, por isso a persiana não desce",
    confirmAllDown: l => `Porta aberta: ${l}. Toque novamente para baixar tudo na mesma`, allDownDoor: l => `Todas as persianas descem, porta aberta: ${l}`, allGoingUp: "Todas as persianas a subir",
    allGoingDown: "Todas as persianas a descer", started: n => `${n} iniciado(s)`,
    both: "Ambas", left: "Esquerda", right: "Direita", topRail: "Calha superior", bottomRail: "Calha inferior",
    covered: p => `${p}% coberto`, down: "Descer", up: "Subir", stop: "Parar", isDown: "Em baixo", isUp: "Em cima", differ: "Esquerda e direita estão diferentes",
    moving: "Em movimento…", unknown: "Posição desconhecida", missing: e => `Entidade não encontrada: ${e}`,
  },
};
// Norwegian: HA uses "nb", but accept "no" and "nn" too
CARD_STRINGS.no = CARD_STRINGS.nn = CARD_STRINGS.nb;

const DEFAULT_BUTTONS = [
  { name: "@up", icon: "mdi:arrow-collapse-up", position: { top: 1, bottom: 99 } },
  { name: "@stop", icon: "mdi:stop", action: "stop" },
  { name: "@down", icon: "mdi:arrow-collapse-down", position: { top: 1, bottom: 1 } },
];
// A blind with only a bottom rail (a roller blind, shutter, skylight, venetian or a bottom-up blind):
// no second rail to bump into, so Up and Down go all the way, to 100 and 0.
const SINGLE_BUTTONS = [
  { name: "@up", icon: "mdi:arrow-collapse-up", position: { bottom: 100 } },
  { name: "@stop", icon: "mdi:stop", action: "stop" },
  { name: "@down", icon: "mdi:arrow-collapse-down", position: { bottom: 0 } },
];
// A top-down blind (only a top rail, fabric fixed at the bottom): lowering the rail opens the window.
const TOP_ONLY_BUTTONS = [
  { name: "@openBtn", icon: "mdi:arrow-collapse-down", position: { top: 99 } },
  { name: "@stop", icon: "mdi:stop", action: "stop" },
  { name: "@closeBtn", icon: "mdi:arrow-collapse-up", position: { top: 0 } },
];
// Look of the blind: cords with tensioners, a headrail above the window and pleats in the fabric. All on by default.
// `to_ceiling` / `to_floor`, not `ceiling` / `floor`: a room's `floor` is the storey it is grouped under.
const LOOK_KEYS = ["cords", "headrail", "pleats", "sill", "wall", "to_ceiling", "to_floor"];
// frame_style: "realistic" (frame, sash, glazing bead, deep sill; the default) or "simple" (a thin frame).
const frameStyle = (card, room) => ((room.frame_style !== undefined ? room.frame_style : card.frame_style) === "simple" ? "simple" : "realistic");
// blind_type: "pleated" (default), "roller" (plain fabric from a roller), "shutter" (a roller shutter outside the window)
// or "venetian" (horizontal slats that tilt, via the cover's tilt position).
const BLIND_TYPES = ["pleated", "roller", "shutter", "venetian", "curtain", "vertical", "skylight", "awning"];
// Types that open sideways (curtain, vertical blind) and types with a tilt slider (venetian, vertical blind).
const SIDEWAYS = ["curtain", "vertical"], TILTING = ["venetian", "vertical"];
// Curtains: the bottom cover is the curtain (position 100 = open). curtain_open says where the fabric gathers when open:
// "center" (two halves that part in the middle, the default), "left" or "right" (one curtain that gathers on that side).
// (Vertical blinds work the same way, with slats that also tilt.)
const curtainOpen = (card, room) => { const v = room.curtain_open !== undefined ? room.curtain_open : card.curtain_open; return v === "left" || v === "right" ? v : "center"; };
// Slats that only tilt (no up/down or sideways): Open = tilt 100, Close = tilt 0.
const TILT_BUTTONS = [
  { name: "@openBtn", icon: "mdi:blinds-open", tilt: 100 },
  { name: "@stop", icon: "mdi:stop", action: "stop" },
  { name: "@closeBtn", icon: "mdi:blinds", tilt: 0 },
];
// An awning: position 100 = fully extended (the fabric all the way out), 0 = retracted.
const AWNING_BUTTONS = [
  { name: "@extendBtn", icon: "mdi:arrow-expand-down", position: { bottom: 100 } },
  { name: "@stop", icon: "mdi:stop", action: "stop" },
  { name: "@retractBtn", icon: "mdi:arrow-collapse-up", position: { bottom: 0 } },
];
const CURTAIN_BUTTONS = [
  { name: "@openBtn", icon: "mdi:curtains", position: { bottom: 100 } },
  { name: "@stop", icon: "mdi:stop", action: "stop" },
  { name: "@closeBtn", icon: "mdi:curtains-closed", position: { bottom: 0 } },
];
// window_ratio: the window's width:height. "tall" (the default), "square", "landscape", "wide", or your own as "3:4".
const RATIOS = { square: 1, landscape: 4 / 3, wide: 2 };
const windowRatio = (card, room) => {
  const v = room.window_ratio !== undefined ? room.window_ratio : card.window_ratio;
  if (v === undefined || v === null || v === "" || v === "tall") return null;
  if (RATIOS[v]) return RATIOS[v];
  const m = String(v).trim().match(/^(\d+(?:[.,]\d+)?)\s*[:/x]\s*(\d+(?:[.,]\d+)?)$/i);
  const n = m ? parseFloat(m[1].replace(",", ".")) / parseFloat(m[2].replace(",", ".")) : parseFloat(v);
  return Number.isFinite(n) && n > 0 ? Math.max(0.25, Math.min(4, n)) : null;
};
// Size of the window picture (frame width and height in px, border not included) for a ratio; null = the classic sizes.
const windowSize = (ratio, split) => {
  if (!ratio) return split ? { w: 120, h: 124, mini: 40 } : { w: 64, h: 124 };
  let W = ratio * 132, H = 132; // with the 4px border on each side
  if (W > 244) { W = 244; H = Math.max(58, W / ratio); }
  const w = Math.round(W) - 8, h = Math.round(H) - 8;
  return { w, h, mini: Math.max(24, Math.round(w / 3)) };
};
// window_panes: the glass panes behind one blind. A number (equal panes) or widths such as "1:2:1" or [1, 2, 1].
const windowPanes = (card, room) => {
  const v = room.window_panes !== undefined ? room.window_panes : card.window_panes;
  const equal = n => n > 1 ? Array(Math.min(6, Math.round(n))).fill(1) : []; // at most 6 panes
  const list = Array.isArray(v) ? v : typeof v === "number" ? equal(v)
    : typeof v === "string" ? (/^\s*\d+\s*$/.test(v) ? equal(+v) : v.split(/[:,\s]+/)) : [];
  const w = list.map(x => +String(x).replace(",", ".")).filter(x => Number.isFinite(x) && x > 0).slice(0, 6);
  return w.length > 1 ? w : null;
};
// vent: panes with a ventilation grille at the top, counted from the left: true (all), 2, "1,2" or [1, 2].
const ventPanes = (card, room) => {
  const v = room.vent !== undefined ? room.vent : card.vent;
  if (v === true) return "all";
  const list = Array.isArray(v) ? v : v === undefined || v === null || v === false ? [] : String(v).split(/[,;\s]+/);
  return new Set(list.map(x => Math.round(+x) - 1).filter(x => Number.isFinite(x) && x >= 0));
};
const ventHtml = (vents, i, left, width, simple) =>
  vents === "all" || (vents && vents.has(i)) ? `<div class="vent${simple ? " simple" : ""}" style="left:${left};width:${width}"></div>` : "";
// The sash(es) of one blind's part of the window, with a mullion between panes, and any ventilation grilles.
const glass = (weights, simple, vents) => {
  if (!weights) return (simple ? "" : `<div class="sash"></div>`) + ventHtml(vents, 0, simple ? "0px" : "3px", simple ? "100%" : "calc(100% - 6px)", simple);
  const sum = weights.reduce((a, b) => a + b, 0), g = simple ? 3 : 4, n = weights.length;
  let at = 0, h = "";
  weights.forEach((wt, i) => {
    const s = at / sum, e = (at + wt) / sum; at += wt;
    const l = i ? g / 2 : 0, r = i < n - 1 ? g / 2 : 0;
    if (!simple) h += `<div class="sash" style="left:calc(${(s * 100).toFixed(3)}% + ${l}px);right:auto;width:calc(${((e - s) * 100).toFixed(3)}% - ${l + r}px)"></div>`;
    const inset = simple ? 0 : 3;
    h += ventHtml(vents, i, `calc(${(s * 100).toFixed(3)}% + ${l + inset}px)`, `calc(${((e - s) * 100).toFixed(3)}% - ${l + r + 2 * inset}px)`, simple);
    if (i < n - 1) h += `<div class="mullion${simple ? " simple" : ""}" style="left:calc(${(e * 100).toFixed(3)}% - ${g / 2}px);width:${g}px"></div>`;
  });
  return h;
};
// facing: the direction the window looks out to, in degrees (0 = north, 90 = east) or as N, NE, E, SE, S, SW, W, NW.
const COMPASS = { n: 0, ne: 45, e: 90, se: 135, s: 180, sw: 225, w: 270, nw: 315 };
const facingDeg = v => {
  if (v === undefined || v === null || v === "") return null;
  const c = COMPASS[String(v).trim().toLowerCase()];
  const n = c !== undefined ? c : parseFloat(v);
  return Number.isFinite(n) ? ((n % 360) + 360) % 360 : null;
};
// Weather in which the sun doesn't shine on a window.
const NO_SUN = ["cloudy", "fog", "rainy", "pouring", "snowy", "snowy-rainy", "hail", "lightning", "lightning-rainy", "clear-night"];
const travelTime = c => { const n = c.travel_time === undefined ? 15 : +c.travel_time; return Number.isFinite(n) && n > 0 ? Math.min(n, 180) : 0; };
const batteryLow = c => { const n = c.battery_low === undefined ? 20 : +c.battery_low; return Number.isFinite(n) ? n : 20; };
const blindType = (card, room) => { const v = room.blind_type !== undefined ? room.blind_type : card.blind_type; return BLIND_TYPES.includes(v) ? v : "pleated"; };
// Cords and pleats belong to pleated blinds: for the other types they are off unless set on.
const lookOn = (card, room, key) => {
  const v = room[key] !== undefined ? room[key] : card[key];
  if (v !== undefined) return v !== false;
  if (key === "wall" || key === "to_ceiling" || key === "to_floor") return false; // the wall (up to a ceiling, down to a floor) is something you turn on
  // A skylight has no headrail and no sill; cords and pleats are for pleated blinds.
  return key === "headrail" || key === "sill" ? blindType(card, room) !== "skylight" : blindType(card, room) === "pleated";
};
const hasBottom = r => !!(r.bottom || r.left_bottom || r.right_bottom);
const hasTopRail = r => !!(r.top || r.left_top || r.right_top);
const topOnly = r => !hasBottom(r) && hasTopRail(r);
// Two rails keep their 1 / 99 so they never press against each other or the headrail.
const defaultButtons = (card, r) => { const type = blindType(card, r); return SIDEWAYS.includes(type) ? CURTAIN_BUTTONS : type === "awning" ? AWNING_BUTTONS
  : topOnly(r) ? TOP_ONLY_BUTTONS : !hasTopRail(r) ? SINGLE_BUTTONS : DEFAULT_BUTTONS; };
// Slats with only a tilt entity, or a cover that reports a tilt but no position: they only turn.
const noPosition = (hass, ent) => { const s = hass && hass.states && hass.states[ent]; return !!(s && s.attributes && s.attributes.current_position === undefined && s.attributes.current_tilt_position !== undefined); };

// Colours: the card stores "#rrggbb" (or any CSS colour typed in YAML); the editor's picker uses [r, g, b].
const COLOR_KEYS = [["fabric_color", "--fabric"], ["rail_color", "--rail"], ["frame_color", "--frame"], ["glass_color", "--glass"], ["wall_color", "--wall"]];
const COLOR_DEFAULTS = { fabric_color: "#e3cdb4", rail_color: "#444444", frame_color: "#8a8a8a", glass_color: "#d6e9f8", wall_color: "#dedad3" };

// Glass that follows the sun (sun.sun elevation in degrees), optionally greyed by the weather.
/** @type {[number, number[]][]} sun elevation in degrees → glass colour */
const SKY = [[-12, [29, 39, 64]], [-6, [75, 74, 122]], [-1, [214, 128, 120]], [2, [242, 164, 119]], [6, [246, 210, 168]], [12, [214, 233, 248]]];
const skyRgb = el => {
  if (!(el > SKY[0][0])) return SKY[0][1];
  for (let i = 1; i < SKY.length; i++) {
    const [e1, c1] = SKY[i - 1], [e2, c2] = SKY[i];
    if (el <= e2) { const f = (el - e1) / (e2 - e1); return c1.map((v, j) => v + (c2[j] - v) * f); }
  }
  return SKY[SKY.length - 1][1];
};
const WEATHER_GREY = { partlycloudy: .25, cloudy: .5, fog: .6, rainy: .55, pouring: .65, "lightning-rainy": .7, lightning: .6, snowy: .45, "snowy-rainy": .55, hail: .6, windy: .15, "windy-variant": .3, exceptional: .5 };
const glassColor = (el, weather) => {
  let c = skyRgb(el);
  const g = WEATHER_GREY[weather] || 0;
  if (g) { const l = .3 * c[0] + .59 * c[1] + .11 * c[2]; c = c.map(v => v + (l - v) * g); } // towards grey of the same brightness
  return `rgb(${c.map(Math.round).join(",")})`;
};
// Frosted foil lets light through but blurs it: a milky version of the glass colour. In daylight it is
// light and white; at night it turns dark with the glass, just a little hazier than clear glass.
const frostColor = rgb => {
  const c = (String(rgb).match(/\d+(\.\d+)?/g) || []).slice(0, 3).map(Number);
  if (c.length < 3) return "";
  const lum = (.3 * c[0] + .59 * c[1] + .11 * c[2]) / 255, k = .05 + .55 * lum;
  return `rgb(${c.map(v => Math.round(v + (236 - v) * k)).join(",")})`;
};
const sunGlassOn = c => c.sun_glass !== false;
// Static drops on the glass for rain, snow and hail (60px tiles).
const DROPS = {
  rain: "url(\"data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2760%27 height=%2760%27%3E%3Ccircle cx=%2727.1%27 cy=%2733.6%27 r=%270.67%27 fill=%27rgba(255,255,255,0.53)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2726.9%27 cy=%2733.4%27 r=%270.20%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2735.2%27 cy=%2711.1%27 r=%270.50%27 fill=%27rgba(255,255,255,0.63)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%275.6%27 cy=%2718.2%27 r=%270.34%27 fill=%27rgba(255,255,255,0.59)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%272.5%27 cy=%2758.9%27 r=%270.69%27 fill=%27rgba(255,255,255,0.57)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%272.3%27 cy=%2758.7%27 r=%270.21%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%279.4%27 cy=%270.9%27 r=%270.82%27 fill=%27rgba(255,255,255,0.42)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%279.2%27 cy=%270.6%27 r=%270.25%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2714.5%27 cy=%271.8%27 r=%270.49%27 fill=%27rgba(255,255,255,0.64)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2731.1%27 cy=%2738.4%27 r=%270.50%27 fill=%27rgba(255,255,255,0.51)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2716.7%27 cy=%2759.9%27 r=%270.70%27 fill=%27rgba(255,255,255,0.60)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2716.5%27 cy=%2759.6%27 r=%270.21%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2718.9%27 cy=%2713.8%27 r=%270.66%27 fill=%27rgba(255,255,255,0.62)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2718.7%27 cy=%2713.5%27 r=%270.20%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2724.0%27 cy=%2750.8%27 r=%270.45%27 fill=%27rgba(255,255,255,0.65)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%270.0%27 cy=%2712.6%27 r=%270.66%27 fill=%27rgba(255,255,255,0.69)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%27-0.2%27 cy=%2712.4%27 r=%270.20%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2723.8%27 cy=%274.4%27 r=%270.55%27 fill=%27rgba(255,255,255,0.44)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%275.2%27 cy=%2720.0%27 r=%270.69%27 fill=%27rgba(255,255,255,0.39)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%275.0%27 cy=%2719.7%27 r=%270.21%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2714.8%27 cy=%276.1%27 r=%270.32%27 fill=%27rgba(255,255,255,0.41)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2733.6%27 cy=%2726.8%27 r=%270.38%27 fill=%27rgba(255,255,255,0.40)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2738.6%27 cy=%277.0%27 r=%270.47%27 fill=%27rgba(255,255,255,0.44)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2758.3%27 cy=%2748.2%27 r=%270.42%27 fill=%27rgba(255,255,255,0.42)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2723.7%27 cy=%2751.3%27 r=%270.89%27 fill=%27rgba(255,255,255,0.70)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2723.4%27 cy=%2751.0%27 r=%270.27%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2712.8%27 cy=%2715.5%27 r=%270.61%27 fill=%27rgba(255,255,255,0.45)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2712.6%27 cy=%2715.3%27 r=%270.18%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%274.4%27 cy=%275.4%27 r=%270.53%27 fill=%27rgba(255,255,255,0.56)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2722.3%27 cy=%2727.2%27 r=%270.68%27 fill=%27rgba(255,255,255,0.55)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2722.1%27 cy=%2727.0%27 r=%270.21%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2752.0%27 cy=%2711.0%27 r=%270.36%27 fill=%27rgba(255,255,255,0.64)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2715.0%27 cy=%2711.4%27 r=%270.60%27 fill=%27rgba(255,255,255,0.42)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2757.0%27 cy=%2752.9%27 r=%270.54%27 fill=%27rgba(255,255,255,0.39)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%272.3%27 cy=%2757.8%27 r=%270.40%27 fill=%27rgba(255,255,255,0.44)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2749.4%27 cy=%2735.8%27 r=%270.42%27 fill=%27rgba(255,255,255,0.60)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%274.1%27 cy=%2713.7%27 r=%270.52%27 fill=%27rgba(255,255,255,0.57)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2716.8%27 cy=%2755.0%27 r=%270.61%27 fill=%27rgba(255,255,255,0.44)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2716.6%27 cy=%2754.8%27 r=%270.18%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2726.7%27 cy=%273.6%27 r=%270.37%27 fill=%27rgba(255,255,255,0.55)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%277.9%27 cy=%2721.7%27 r=%270.66%27 fill=%27rgba(255,255,255,0.58)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%277.7%27 cy=%2721.5%27 r=%270.20%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2741.5%27 cy=%2735.1%27 r=%270.57%27 fill=%27rgba(255,255,255,0.36)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2754.6%27 cy=%2742.1%27 r=%271.10%27 fill=%27rgba(255,255,255,0.57)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2754.3%27 cy=%2741.7%27 r=%270.33%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2728.9%27 cy=%2743.8%27 r=%270.43%27 fill=%27rgba(255,255,255,0.38)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2732.8%27 cy=%2744.2%27 r=%270.66%27 fill=%27rgba(255,255,255,0.60)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2732.6%27 cy=%2744.0%27 r=%270.20%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2747.6%27 cy=%2754.9%27 r=%270.44%27 fill=%27rgba(255,255,255,0.67)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2752.3%27 cy=%2725.0%27 r=%270.62%27 fill=%27rgba(255,255,255,0.55)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2752.1%27 cy=%2724.8%27 r=%270.18%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2737.5%27 cy=%2722.9%27 r=%270.53%27 fill=%27rgba(255,255,255,0.38)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2738.4%27 cy=%2759.6%27 r=%270.65%27 fill=%27rgba(255,255,255,0.49)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2738.2%27 cy=%2759.4%27 r=%270.20%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2744.1%27 cy=%2734.9%27 r=%270.48%27 fill=%27rgba(255,255,255,0.38)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2745.0%27 cy=%271.8%27 r=%270.54%27 fill=%27rgba(255,255,255,0.43)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2741.9%27 cy=%2729.8%27 r=%270.55%27 fill=%27rgba(255,255,255,0.44)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%270.7%27 cy=%2718.1%27 r=%270.57%27 fill=%27rgba(255,255,255,0.41)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2754.3%27 cy=%2739.6%27 r=%270.48%27 fill=%27rgba(255,255,255,0.46)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2740.0%27 cy=%2711.9%27 r=%270.47%27 fill=%27rgba(255,255,255,0.67)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2752.8%27 cy=%2723.1%27 r=%270.53%27 fill=%27rgba(255,255,255,0.40)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2729.8%27 cy=%2750.2%27 r=%270.64%27 fill=%27rgba(255,255,255,0.68)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2729.6%27 cy=%2750.0%27 r=%270.19%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2716.6%27 cy=%2710.1%27 r=%270.48%27 fill=%27rgba(255,255,255,0.42)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2724.8%27 cy=%2737.5%27 r=%270.50%27 fill=%27rgba(255,255,255,0.64)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2758.9%27 cy=%2727.1%27 r=%270.53%27 fill=%27rgba(255,255,255,0.66)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%272.5%27 cy=%2742.5%27 r=%270.53%27 fill=%27rgba(255,255,255,0.63)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%271.1%27 cy=%278.2%27 r=%270.77%27 fill=%27rgba(255,255,255,0.64)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%270.9%27 cy=%277.9%27 r=%270.23%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2714.2%27 cy=%278.5%27 r=%270.32%27 fill=%27rgba(255,255,255,0.51)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2737.8%27 cy=%2739.3%27 r=%270.62%27 fill=%27rgba(255,255,255,0.59)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2737.6%27 cy=%2739.1%27 r=%270.19%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2712.0%27 cy=%2728.5%27 r=%270.59%27 fill=%27rgba(255,255,255,0.52)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2742.9%27 cy=%2710.7%27 r=%270.41%27 fill=%27rgba(255,255,255,0.59)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2731.2%27 cy=%2736.9%27 r=%270.60%27 fill=%27rgba(255,255,255,0.63)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2731.0%27 cy=%2736.7%27 r=%270.18%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2754.4%27 cy=%275.2%27 r=%270.67%27 fill=%27rgba(255,255,255,0.40)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2754.2%27 cy=%275.0%27 r=%270.20%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2727.2%27 cy=%2737.5%27 r=%270.66%27 fill=%27rgba(255,255,255,0.55)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2727.0%27 cy=%2737.3%27 r=%270.20%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2752.8%27 cy=%2747.8%27 r=%270.68%27 fill=%27rgba(255,255,255,0.58)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2752.6%27 cy=%2747.6%27 r=%270.20%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2712.3%27 cy=%2743.3%27 r=%270.63%27 fill=%27rgba(255,255,255,0.60)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2712.1%27 cy=%2743.1%27 r=%270.19%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2712.8%27 cy=%2754.0%27 r=%270.69%27 fill=%27rgba(255,255,255,0.54)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2712.6%27 cy=%2753.8%27 r=%270.21%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2747.4%27 cy=%2719.2%27 r=%270.66%27 fill=%27rgba(255,255,255,0.47)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2747.2%27 cy=%2719.0%27 r=%270.20%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%275.0%27 cy=%2726.5%27 r=%270.52%27 fill=%27rgba(255,255,255,0.52)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%271.7%27 cy=%2748.5%27 r=%270.33%27 fill=%27rgba(255,255,255,0.41)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2720.1%27 cy=%2747.3%27 r=%270.57%27 fill=%27rgba(255,255,255,0.53)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2743.4%27 cy=%2750.4%27 r=%270.58%27 fill=%27rgba(255,255,255,0.52)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2756.9%27 cy=%275.2%27 r=%270.39%27 fill=%27rgba(255,255,255,0.45)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2743.7%27 cy=%2738.3%27 r=%270.51%27 fill=%27rgba(255,255,255,0.55)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2718.7%27 cy=%2722.9%27 r=%270.64%27 fill=%27rgba(255,255,255,0.42)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2718.5%27 cy=%2722.6%27 r=%270.19%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2751.0%27 cy=%2758.1%27 r=%270.51%27 fill=%27rgba(255,255,255,0.42)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2732.2%27 cy=%2730.2%27 r=%270.87%27 fill=%27rgba(255,255,255,0.69)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2731.9%27 cy=%2729.9%27 r=%270.26%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2731.0%27 cy=%2724.0%27 r=%270.62%27 fill=%27rgba(255,255,255,0.52)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2730.8%27 cy=%2723.8%27 r=%270.19%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2741.5%27 cy=%274.0%27 r=%270.52%27 fill=%27rgba(255,255,255,0.68)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2755.4%27 cy=%2716.2%27 r=%270.78%27 fill=%27rgba(255,255,255,0.50)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2755.2%27 cy=%2715.9%27 r=%270.23%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2748.9%27 cy=%2754.0%27 r=%270.49%27 fill=%27rgba(255,255,255,0.42)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2737.1%27 cy=%2755.5%27 r=%270.35%27 fill=%27rgba(255,255,255,0.36)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2711.6%27 cy=%2713.6%27 r=%270.57%27 fill=%27rgba(255,255,255,0.47)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2737.2%27 cy=%276.3%27 r=%270.95%27 fill=%27rgba(255,255,255,0.53)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2736.9%27 cy=%276.0%27 r=%270.28%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2715.0%27 cy=%2711.9%27 r=%270.51%27 fill=%27rgba(255,255,255,0.48)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2724.8%27 cy=%2731.8%27 r=%270.36%27 fill=%27rgba(255,255,255,0.57)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2738.3%27 cy=%2731.8%27 r=%270.64%27 fill=%27rgba(255,255,255,0.65)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2738.1%27 cy=%2731.6%27 r=%270.19%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2714.0%27 cy=%2744.4%27 r=%270.62%27 fill=%27rgba(255,255,255,0.46)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2713.8%27 cy=%2744.2%27 r=%270.19%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2718.9%27 cy=%2755.4%27 r=%270.39%27 fill=%27rgba(255,255,255,0.66)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%278.0%27 cy=%2714.4%27 r=%270.59%27 fill=%27rgba(255,255,255,0.38)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2749.9%27 cy=%2725.3%27 r=%270.99%27 fill=%27rgba(255,255,255,0.49)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2749.6%27 cy=%2725.0%27 r=%270.30%27 fill=%27rgba(255,255,255,.95)%27/%3E%3C/svg%3E\")",
  pour: "url(\"data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2760%27 height=%2760%27%3E%3Ccircle cx=%2741.1%27 cy=%271.1%27 r=%270.46%27 fill=%27rgba(255,255,255,0.67)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2758.1%27 cy=%276.9%27 r=%270.63%27 fill=%27rgba(255,255,255,0.53)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2757.9%27 cy=%276.7%27 r=%270.19%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2741.1%27 cy=%2711.3%27 r=%270.62%27 fill=%27rgba(255,255,255,0.36)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2741.0%27 cy=%2711.1%27 r=%270.19%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2733.1%27 cy=%2730.9%27 r=%271.06%27 fill=%27rgba(255,255,255,0.41)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2732.8%27 cy=%2730.5%27 r=%270.32%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2712.2%27 cy=%2750.4%27 r=%270.89%27 fill=%27rgba(255,255,255,0.38)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2712.0%27 cy=%2750.1%27 r=%270.27%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%273.7%27 cy=%2757.1%27 r=%270.60%27 fill=%27rgba(255,255,255,0.46)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%273.5%27 cy=%2756.9%27 r=%270.18%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2728.0%27 cy=%2730.9%27 r=%270.59%27 fill=%27rgba(255,255,255,0.35)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2742.1%27 cy=%2750.7%27 r=%270.45%27 fill=%27rgba(255,255,255,0.61)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2724.3%27 cy=%2711.7%27 r=%270.44%27 fill=%27rgba(255,255,255,0.36)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2753.6%27 cy=%2748.1%27 r=%270.74%27 fill=%27rgba(255,255,255,0.57)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2753.4%27 cy=%2747.8%27 r=%270.22%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2724.3%27 cy=%2736.0%27 r=%270.63%27 fill=%27rgba(255,255,255,0.63)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2724.1%27 cy=%2735.8%27 r=%270.19%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2715.5%27 cy=%2754.7%27 r=%270.76%27 fill=%27rgba(255,255,255,0.64)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2715.3%27 cy=%2754.4%27 r=%270.23%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2724.3%27 cy=%2753.8%27 r=%270.83%27 fill=%27rgba(255,255,255,0.62)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2724.1%27 cy=%2753.5%27 r=%270.25%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2745.9%27 cy=%2724.3%27 r=%271.20%27 fill=%27rgba(255,255,255,0.47)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2745.6%27 cy=%2723.9%27 r=%270.36%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2728.1%27 cy=%270.6%27 r=%270.55%27 fill=%27rgba(255,255,255,0.57)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2713.9%27 cy=%2756.7%27 r=%270.72%27 fill=%27rgba(255,255,255,0.58)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2713.7%27 cy=%2756.4%27 r=%270.21%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2734.2%27 cy=%2732.0%27 r=%270.56%27 fill=%27rgba(255,255,255,0.57)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2742.1%27 cy=%2745.7%27 r=%271.42%27 fill=%27rgba(255,255,255,0.57)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2741.6%27 cy=%2745.2%27 r=%270.43%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2744.3%27 cy=%2715.4%27 r=%270.91%27 fill=%27rgba(255,255,255,0.42)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2744.1%27 cy=%2715.1%27 r=%270.27%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2722.5%27 cy=%275.9%27 r=%270.49%27 fill=%27rgba(255,255,255,0.54)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2730.5%27 cy=%2758.0%27 r=%270.66%27 fill=%27rgba(255,255,255,0.57)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2730.3%27 cy=%2757.8%27 r=%270.20%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2748.6%27 cy=%274.6%27 r=%270.68%27 fill=%27rgba(255,255,255,0.37)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2748.4%27 cy=%274.3%27 r=%270.20%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2755.8%27 cy=%279.6%27 r=%270.61%27 fill=%27rgba(255,255,255,0.52)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2755.6%27 cy=%279.4%27 r=%270.18%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2736.7%27 cy=%273.5%27 r=%270.87%27 fill=%27rgba(255,255,255,0.53)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2736.4%27 cy=%273.2%27 r=%270.26%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2735.9%27 cy=%2721.9%27 r=%270.51%27 fill=%27rgba(255,255,255,0.55)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2717.0%27 cy=%2743.0%27 r=%270.82%27 fill=%27rgba(255,255,255,0.44)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2716.8%27 cy=%2742.7%27 r=%270.25%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%272.6%27 cy=%279.4%27 r=%270.77%27 fill=%27rgba(255,255,255,0.66)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%272.3%27 cy=%279.1%27 r=%270.23%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2744.9%27 cy=%273.0%27 r=%270.89%27 fill=%27rgba(255,255,255,0.38)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2744.6%27 cy=%272.7%27 r=%270.27%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2754.3%27 cy=%2725.8%27 r=%270.61%27 fill=%27rgba(255,255,255,0.44)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2754.1%27 cy=%2725.6%27 r=%270.18%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2731.4%27 cy=%2756.2%27 r=%270.75%27 fill=%27rgba(255,255,255,0.69)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2731.2%27 cy=%2756.0%27 r=%270.22%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2749.0%27 cy=%2736.2%27 r=%270.41%27 fill=%27rgba(255,255,255,0.51)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2712.2%27 cy=%273.1%27 r=%271.02%27 fill=%27rgba(255,255,255,0.51)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2711.9%27 cy=%272.8%27 r=%270.31%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2740.1%27 cy=%2727.3%27 r=%270.49%27 fill=%27rgba(255,255,255,0.50)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2746.7%27 cy=%2731.8%27 r=%270.90%27 fill=%27rgba(255,255,255,0.61)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2746.4%27 cy=%2731.5%27 r=%270.27%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2714.3%27 cy=%276.8%27 r=%270.84%27 fill=%27rgba(255,255,255,0.57)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2714.1%27 cy=%276.5%27 r=%270.25%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2721.6%27 cy=%2716.3%27 r=%270.73%27 fill=%27rgba(255,255,255,0.56)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2721.3%27 cy=%2716.0%27 r=%270.22%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2738.0%27 cy=%2745.2%27 r=%270.45%27 fill=%27rgba(255,255,255,0.69)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2754.9%27 cy=%2752.7%27 r=%270.59%27 fill=%27rgba(255,255,255,0.44)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2725.5%27 cy=%2737.4%27 r=%270.41%27 fill=%27rgba(255,255,255,0.38)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%275.2%27 cy=%2740.6%27 r=%270.65%27 fill=%27rgba(255,255,255,0.48)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%275.0%27 cy=%2740.3%27 r=%270.20%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2728.7%27 cy=%2712.6%27 r=%270.54%27 fill=%27rgba(255,255,255,0.64)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%274.5%27 cy=%277.2%27 r=%270.80%27 fill=%27rgba(255,255,255,0.62)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%274.2%27 cy=%276.9%27 r=%270.24%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2712.8%27 cy=%2725.5%27 r=%270.49%27 fill=%27rgba(255,255,255,0.48)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2739.2%27 cy=%2759.4%27 r=%270.53%27 fill=%27rgba(255,255,255,0.61)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2755.2%27 cy=%2725.7%27 r=%270.88%27 fill=%27rgba(255,255,255,0.66)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2755.0%27 cy=%2725.3%27 r=%270.27%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%274.7%27 cy=%275.0%27 r=%270.66%27 fill=%27rgba(255,255,255,0.59)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%274.5%27 cy=%274.8%27 r=%270.20%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2717.9%27 cy=%2746.5%27 r=%270.39%27 fill=%27rgba(255,255,255,0.58)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%274.9%27 cy=%2718.2%27 r=%270.75%27 fill=%27rgba(255,255,255,0.45)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%274.7%27 cy=%2718.0%27 r=%270.22%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%278.6%27 cy=%2721.5%27 r=%270.75%27 fill=%27rgba(255,255,255,0.39)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%278.4%27 cy=%2721.2%27 r=%270.22%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2742.6%27 cy=%2734.2%27 r=%270.86%27 fill=%27rgba(255,255,255,0.67)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2742.3%27 cy=%2733.9%27 r=%270.26%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2726.3%27 cy=%2748.2%27 r=%270.52%27 fill=%27rgba(255,255,255,0.49)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2756.1%27 cy=%2753.7%27 r=%270.49%27 fill=%27rgba(255,255,255,0.48)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2721.8%27 cy=%2723.7%27 r=%270.56%27 fill=%27rgba(255,255,255,0.55)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2747.8%27 cy=%2732.4%27 r=%270.81%27 fill=%27rgba(255,255,255,0.41)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2747.6%27 cy=%2732.2%27 r=%270.24%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2745.5%27 cy=%2752.9%27 r=%270.81%27 fill=%27rgba(255,255,255,0.53)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2745.3%27 cy=%2752.6%27 r=%270.24%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2732.6%27 cy=%2734.0%27 r=%270.88%27 fill=%27rgba(255,255,255,0.63)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2732.4%27 cy=%2733.7%27 r=%270.26%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%273.8%27 cy=%2732.8%27 r=%271.25%27 fill=%27rgba(255,255,255,0.38)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%273.5%27 cy=%2732.4%27 r=%270.38%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2744.2%27 cy=%2753.9%27 r=%270.40%27 fill=%27rgba(255,255,255,0.40)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2744.7%27 cy=%2738.9%27 r=%270.48%27 fill=%27rgba(255,255,255,0.62)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2731.3%27 cy=%2745.9%27 r=%270.57%27 fill=%27rgba(255,255,255,0.69)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2740.3%27 cy=%2729.6%27 r=%270.65%27 fill=%27rgba(255,255,255,0.60)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2740.1%27 cy=%2729.4%27 r=%270.19%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2754.9%27 cy=%2724.6%27 r=%270.80%27 fill=%27rgba(255,255,255,0.65)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2754.7%27 cy=%2724.4%27 r=%270.24%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2748.4%27 cy=%2750.0%27 r=%270.84%27 fill=%27rgba(255,255,255,0.57)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2748.1%27 cy=%2749.7%27 r=%270.25%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2731.4%27 cy=%2742.6%27 r=%270.79%27 fill=%27rgba(255,255,255,0.50)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2731.2%27 cy=%2742.3%27 r=%270.24%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%278.8%27 cy=%2744.5%27 r=%270.90%27 fill=%27rgba(255,255,255,0.41)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%278.5%27 cy=%2744.2%27 r=%270.27%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2712.3%27 cy=%2725.5%27 r=%270.51%27 fill=%27rgba(255,255,255,0.37)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2718.5%27 cy=%276.9%27 r=%270.71%27 fill=%27rgba(255,255,255,0.41)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2718.3%27 cy=%276.6%27 r=%270.21%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%273.7%27 cy=%2727.5%27 r=%270.67%27 fill=%27rgba(255,255,255,0.36)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%273.5%27 cy=%2727.3%27 r=%270.20%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%276.5%27 cy=%2711.1%27 r=%270.47%27 fill=%27rgba(255,255,255,0.60)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2735.7%27 cy=%2713.4%27 r=%270.45%27 fill=%27rgba(255,255,255,0.41)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2745.5%27 cy=%2718.7%27 r=%270.65%27 fill=%27rgba(255,255,255,0.52)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2745.3%27 cy=%2718.5%27 r=%270.20%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2715.6%27 cy=%2753.2%27 r=%270.85%27 fill=%27rgba(255,255,255,0.54)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2715.4%27 cy=%2752.9%27 r=%270.26%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2757.4%27 cy=%2729.0%27 r=%270.75%27 fill=%27rgba(255,255,255,0.68)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2757.2%27 cy=%2728.7%27 r=%270.23%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2748.1%27 cy=%2723.1%27 r=%270.64%27 fill=%27rgba(255,255,255,0.45)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2747.9%27 cy=%2722.9%27 r=%270.19%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2759.4%27 cy=%2739.5%27 r=%270.77%27 fill=%27rgba(255,255,255,0.52)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2759.2%27 cy=%2739.2%27 r=%270.23%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2722.3%27 cy=%2747.8%27 r=%270.74%27 fill=%27rgba(255,255,255,0.41)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2722.1%27 cy=%2747.5%27 r=%270.22%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%279.4%27 cy=%2719.3%27 r=%270.49%27 fill=%27rgba(255,255,255,0.53)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2738.2%27 cy=%2759.6%27 r=%270.50%27 fill=%27rgba(255,255,255,0.40)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2746.2%27 cy=%270.1%27 r=%270.80%27 fill=%27rgba(255,255,255,0.64)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2746.0%27 cy=%27-0.2%27 r=%270.24%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%274.9%27 cy=%2716.2%27 r=%271.19%27 fill=%27rgba(255,255,255,0.52)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%274.6%27 cy=%2715.8%27 r=%270.36%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2728.1%27 cy=%2757.3%27 r=%270.67%27 fill=%27rgba(255,255,255,0.46)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2727.9%27 cy=%2757.1%27 r=%270.20%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2747.4%27 cy=%2725.0%27 r=%271.37%27 fill=%27rgba(255,255,255,0.64)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2746.9%27 cy=%2724.5%27 r=%270.41%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2712.5%27 cy=%2732.6%27 r=%270.64%27 fill=%27rgba(255,255,255,0.64)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2712.3%27 cy=%2732.4%27 r=%270.19%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2718.7%27 cy=%2718.6%27 r=%270.39%27 fill=%27rgba(255,255,255,0.51)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2742.9%27 cy=%2721.6%27 r=%271.16%27 fill=%27rgba(255,255,255,0.49)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2742.6%27 cy=%2721.2%27 r=%270.35%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2727.7%27 cy=%2758.0%27 r=%270.81%27 fill=%27rgba(255,255,255,0.35)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2727.5%27 cy=%2757.7%27 r=%270.24%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2722.6%27 cy=%2742.6%27 r=%270.48%27 fill=%27rgba(255,255,255,0.51)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%270.6%27 cy=%2759.5%27 r=%270.79%27 fill=%27rgba(255,255,255,0.57)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%270.4%27 cy=%2759.2%27 r=%270.24%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2717.4%27 cy=%2722.6%27 r=%270.65%27 fill=%27rgba(255,255,255,0.47)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2717.2%27 cy=%2722.3%27 r=%270.19%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2723.5%27 cy=%2740.0%27 r=%270.49%27 fill=%27rgba(255,255,255,0.61)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2719.8%27 cy=%2756.7%27 r=%270.66%27 fill=%27rgba(255,255,255,0.47)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2719.6%27 cy=%2756.5%27 r=%270.20%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2749.6%27 cy=%275.5%27 r=%270.68%27 fill=%27rgba(255,255,255,0.59)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2749.4%27 cy=%275.3%27 r=%270.21%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2742.5%27 cy=%2710.8%27 r=%270.57%27 fill=%27rgba(255,255,255,0.56)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%275.4%27 cy=%2713.6%27 r=%270.70%27 fill=%27rgba(255,255,255,0.49)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%275.2%27 cy=%2713.4%27 r=%270.21%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%274.4%27 cy=%2755.2%27 r=%270.58%27 fill=%27rgba(255,255,255,0.58)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2746.0%27 cy=%2749.3%27 r=%270.56%27 fill=%27rgba(255,255,255,0.49)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%270.9%27 cy=%2724.0%27 r=%270.73%27 fill=%27rgba(255,255,255,0.63)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%270.7%27 cy=%2723.8%27 r=%270.22%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2739.6%27 cy=%2736.5%27 r=%270.36%27 fill=%27rgba(255,255,255,0.47)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2739.0%27 cy=%276.4%27 r=%270.56%27 fill=%27rgba(255,255,255,0.63)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2749.5%27 cy=%2736.7%27 r=%270.44%27 fill=%27rgba(255,255,255,0.67)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2732.9%27 cy=%2721.2%27 r=%271.00%27 fill=%27rgba(255,255,255,0.60)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2732.6%27 cy=%2720.8%27 r=%270.30%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2759.2%27 cy=%2731.0%27 r=%270.74%27 fill=%27rgba(255,255,255,0.42)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2759.0%27 cy=%2730.7%27 r=%270.22%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2756.7%27 cy=%2737.6%27 r=%270.73%27 fill=%27rgba(255,255,255,0.44)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2756.5%27 cy=%2737.4%27 r=%270.22%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2734.6%27 cy=%2741.8%27 r=%270.53%27 fill=%27rgba(255,255,255,0.48)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2727.8%27 cy=%277.4%27 r=%271.42%27 fill=%27rgba(255,255,255,0.67)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2727.4%27 cy=%276.9%27 r=%270.43%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2732.6%27 cy=%2733.6%27 r=%270.66%27 fill=%27rgba(255,255,255,0.67)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2732.4%27 cy=%2733.4%27 r=%270.20%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2759.5%27 cy=%2749.1%27 r=%271.09%27 fill=%27rgba(255,255,255,0.64)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2759.2%27 cy=%2748.7%27 r=%270.33%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2717.3%27 cy=%2753.8%27 r=%270.48%27 fill=%27rgba(255,255,255,0.64)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2711.1%27 cy=%2732.9%27 r=%270.63%27 fill=%27rgba(255,255,255,0.41)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2710.9%27 cy=%2732.7%27 r=%270.19%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2759.2%27 cy=%2756.4%27 r=%270.71%27 fill=%27rgba(255,255,255,0.58)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2759.0%27 cy=%2756.1%27 r=%270.21%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2744.3%27 cy=%2722.9%27 r=%270.68%27 fill=%27rgba(255,255,255,0.36)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2744.1%27 cy=%2722.7%27 r=%270.20%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2712.0%27 cy=%2728.1%27 r=%270.43%27 fill=%27rgba(255,255,255,0.55)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2710.4%27 cy=%2731.2%27 r=%270.50%27 fill=%27rgba(255,255,255,0.47)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2738.5%27 cy=%272.3%27 r=%271.15%27 fill=%27rgba(255,255,255,0.69)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2738.2%27 cy=%271.9%27 r=%270.35%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2736.0%27 cy=%2728.2%27 r=%270.58%27 fill=%27rgba(255,255,255,0.59)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2745.5%27 cy=%2745.1%27 r=%270.62%27 fill=%27rgba(255,255,255,0.64)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2745.3%27 cy=%2744.9%27 r=%270.19%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2751.3%27 cy=%2724.5%27 r=%270.59%27 fill=%27rgba(255,255,255,0.67)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2731.6%27 cy=%2731.5%27 r=%270.59%27 fill=%27rgba(255,255,255,0.46)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%273.3%27 cy=%2743.5%27 r=%270.85%27 fill=%27rgba(255,255,255,0.56)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%273.0%27 cy=%2743.2%27 r=%270.25%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2745.1%27 cy=%2718.3%27 r=%271.08%27 fill=%27rgba(255,255,255,0.39)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2744.8%27 cy=%2717.9%27 r=%270.32%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2726.8%27 cy=%2730.2%27 r=%270.91%27 fill=%27rgba(255,255,255,0.59)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2726.5%27 cy=%2729.8%27 r=%270.27%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2731.6%27 cy=%2714.3%27 r=%270.52%27 fill=%27rgba(255,255,255,0.43)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%274.1%27 cy=%2754.7%27 r=%270.88%27 fill=%27rgba(255,255,255,0.65)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%273.8%27 cy=%2754.4%27 r=%270.26%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2725.3%27 cy=%2748.3%27 r=%270.47%27 fill=%27rgba(255,255,255,0.55)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2754.2%27 cy=%275.9%27 r=%271.26%27 fill=%27rgba(255,255,255,0.54)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2753.8%27 cy=%275.5%27 r=%270.38%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2757.1%27 cy=%270.0%27 r=%270.48%27 fill=%27rgba(255,255,255,0.46)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%273.8%27 cy=%2753.7%27 r=%270.80%27 fill=%27rgba(255,255,255,0.47)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%273.5%27 cy=%2753.4%27 r=%270.24%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2735.1%27 cy=%272.8%27 r=%270.37%27 fill=%27rgba(255,255,255,0.46)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2729.9%27 cy=%2756.0%27 r=%270.89%27 fill=%27rgba(255,255,255,0.42)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2729.6%27 cy=%2755.7%27 r=%270.27%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Ccircle cx=%2717.7%27 cy=%2755.4%27 r=%270.84%27 fill=%27rgba(255,255,255,0.64)%27 stroke=%27rgba(40,50,70,.3)%27 stroke-width=%27.25%27/%3E%3Ccircle cx=%2717.5%27 cy=%2755.1%27 r=%270.25%27 fill=%27rgba(255,255,255,.95)%27/%3E%3Cpath d=%27M21.2 25.5v3.5%27 stroke=%27rgba(255,255,255,.35)%27 stroke-width=%27.6%27 stroke-linecap=%27round%27/%3E%3Cpath d=%27M52.8 53.8v3.6%27 stroke=%27rgba(255,255,255,.35)%27 stroke-width=%27.6%27 stroke-linecap=%27round%27/%3E%3Cpath d=%27M37.9 10.3v5.6%27 stroke=%27rgba(255,255,255,.35)%27 stroke-width=%27.6%27 stroke-linecap=%27round%27/%3E%3Cpath d=%27M3.0 5.7v5.2%27 stroke=%27rgba(255,255,255,.35)%27 stroke-width=%27.6%27 stroke-linecap=%27round%27/%3E%3Cpath d=%27M18.8 48.6v5.6%27 stroke=%27rgba(255,255,255,.35)%27 stroke-width=%27.6%27 stroke-linecap=%27round%27/%3E%3Cpath d=%27M42.8 7.3v5.1%27 stroke=%27rgba(255,255,255,.35)%27 stroke-width=%27.6%27 stroke-linecap=%27round%27/%3E%3C/svg%3E\")",
  snow: "url(\"data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2760%27 height=%2760%27%3E%3Cpath d=%27M4.7 44.5h3.1M5.4 43.2l1.5 2.6M6.9 43.2l-1.5 2.6%27 stroke=%27rgba(60,75,100,.4)%27 stroke-width=%271.5%27 stroke-linecap=%27round%27/%3E%3Cg stroke=%27rgba(255,255,255,.98)%27 stroke-width=%27.7%27 stroke-linecap=%27round%27%3E%3Cpath d=%27M4.7 44.5h3.1M5.4 43.2l1.5 2.6M6.9 43.2l-1.5 2.6%27/%3E%3C/g%3E%3Cpath d=%27M14.1 24.1h4.5M15.2 22.1l2.3 3.9M17.5 22.1l-2.3 3.9%27 stroke=%27rgba(60,75,100,.4)%27 stroke-width=%271.5%27 stroke-linecap=%27round%27/%3E%3Cg stroke=%27rgba(255,255,255,.98)%27 stroke-width=%27.7%27 stroke-linecap=%27round%27%3E%3Cpath d=%27M14.1 24.1h4.5M15.2 22.1l2.3 3.9M17.5 22.1l-2.3 3.9%27/%3E%3C/g%3E%3Cpath d=%27M5.4 27.3h3.9M6.4 25.6l1.9 3.4M8.3 25.6l-1.9 3.4%27 stroke=%27rgba(60,75,100,.4)%27 stroke-width=%271.5%27 stroke-linecap=%27round%27/%3E%3Cg stroke=%27rgba(255,255,255,.98)%27 stroke-width=%27.7%27 stroke-linecap=%27round%27%3E%3Cpath d=%27M5.4 27.3h3.9M6.4 25.6l1.9 3.4M8.3 25.6l-1.9 3.4%27/%3E%3C/g%3E%3Cpath d=%27M48.4 47.2h4.5M49.6 45.3l2.3 3.9M51.8 45.3l-2.3 3.9%27 stroke=%27rgba(60,75,100,.4)%27 stroke-width=%271.5%27 stroke-linecap=%27round%27/%3E%3Cg stroke=%27rgba(255,255,255,.98)%27 stroke-width=%27.7%27 stroke-linecap=%27round%27%3E%3Cpath d=%27M48.4 47.2h4.5M49.6 45.3l2.3 3.9M51.8 45.3l-2.3 3.9%27/%3E%3C/g%3E%3Cpath d=%27M16.3 25.4h3.5M17.2 23.9l1.8 3.0M18.9 23.9l-1.8 3.0%27 stroke=%27rgba(60,75,100,.4)%27 stroke-width=%271.5%27 stroke-linecap=%27round%27/%3E%3Cg stroke=%27rgba(255,255,255,.98)%27 stroke-width=%27.7%27 stroke-linecap=%27round%27%3E%3Cpath d=%27M16.3 25.4h3.5M17.2 23.9l1.8 3.0M18.9 23.9l-1.8 3.0%27/%3E%3C/g%3E%3Cpath d=%27M49.2 54.7h3.1M50.0 53.4l1.6 2.7M51.5 53.4l-1.6 2.7%27 stroke=%27rgba(60,75,100,.4)%27 stroke-width=%271.5%27 stroke-linecap=%27round%27/%3E%3Cg stroke=%27rgba(255,255,255,.98)%27 stroke-width=%27.7%27 stroke-linecap=%27round%27%3E%3Cpath d=%27M49.2 54.7h3.1M50.0 53.4l1.6 2.7M51.5 53.4l-1.6 2.7%27/%3E%3C/g%3E%3Cpath d=%27M10.9 15.5h3.3M11.7 14.1l1.6 2.8M13.3 14.1l-1.6 2.8%27 stroke=%27rgba(60,75,100,.4)%27 stroke-width=%271.5%27 stroke-linecap=%27round%27/%3E%3Cg stroke=%27rgba(255,255,255,.98)%27 stroke-width=%27.7%27 stroke-linecap=%27round%27%3E%3Cpath d=%27M10.9 15.5h3.3M11.7 14.1l1.6 2.8M13.3 14.1l-1.6 2.8%27/%3E%3C/g%3E%3Cpath d=%27M27.5 34.8h3.3M28.4 33.4l1.7 2.9M30.0 33.4l-1.7 2.9%27 stroke=%27rgba(60,75,100,.4)%27 stroke-width=%271.5%27 stroke-linecap=%27round%27/%3E%3Cg stroke=%27rgba(255,255,255,.98)%27 stroke-width=%27.7%27 stroke-linecap=%27round%27%3E%3Cpath d=%27M27.5 34.8h3.3M28.4 33.4l1.7 2.9M30.0 33.4l-1.7 2.9%27/%3E%3C/g%3E%3C/svg%3E\")",
  hail: "url(\"data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2760%27 height=%2760%27%3E%3Ccircle cx=%273.2%27 cy=%2725.6%27 r=%271.2%27 fill=%27rgba(255,255,255,.95)%27 stroke=%27rgba(60,75,100,.45)%27 stroke-width=%27.6%27/%3E%3Ccircle cx=%2733.6%27 cy=%2754.5%27 r=%271.4%27 fill=%27rgba(255,255,255,.95)%27 stroke=%27rgba(60,75,100,.45)%27 stroke-width=%27.6%27/%3E%3Ccircle cx=%2730.8%27 cy=%2736.4%27 r=%271.4%27 fill=%27rgba(255,255,255,.95)%27 stroke=%27rgba(60,75,100,.45)%27 stroke-width=%27.6%27/%3E%3Ccircle cx=%275.9%27 cy=%2751.6%27 r=%271.5%27 fill=%27rgba(255,255,255,.95)%27 stroke=%27rgba(60,75,100,.45)%27 stroke-width=%27.6%27/%3E%3Ccircle cx=%2750.2%27 cy=%2746.1%27 r=%271.2%27 fill=%27rgba(255,255,255,.95)%27 stroke=%27rgba(60,75,100,.45)%27 stroke-width=%27.6%27/%3E%3Ccircle cx=%2724.5%27 cy=%278.6%27 r=%271.4%27 fill=%27rgba(255,255,255,.95)%27 stroke=%27rgba(60,75,100,.45)%27 stroke-width=%27.6%27/%3E%3Ccircle cx=%276.4%27 cy=%276.6%27 r=%271.1%27 fill=%27rgba(255,255,255,.95)%27 stroke=%27rgba(60,75,100,.45)%27 stroke-width=%27.6%27/%3E%3Ccircle cx=%2711.8%27 cy=%2721.4%27 r=%271.0%27 fill=%27rgba(255,255,255,.95)%27 stroke=%27rgba(60,75,100,.45)%27 stroke-width=%27.6%27/%3E%3Ccircle cx=%273.0%27 cy=%2711.2%27 r=%271.1%27 fill=%27rgba(255,255,255,.95)%27 stroke=%27rgba(60,75,100,.45)%27 stroke-width=%27.6%27/%3E%3C/svg%3E\")",
};
const WEATHER_DROPS = { rainy: "rain", "lightning-rainy": "rain", "snowy-rainy": "rain", pouring: "pour", snowy: "snow", hail: "hail" };
const dropsOn = c => !!c.weather && c.rain_drops !== false;
const cssColor = v => Array.isArray(v) && v.length === 3 ? `rgb(${v.map(n => Math.round(+n) || 0).join(",")})`
  : typeof v === "string" && /^[#a-z0-9(),.%\s-]+$/i.test(v.trim()) ? v.trim() : "";
const toHex = v => "#" + v.map(n => Math.max(0, Math.min(255, Math.round(+n) || 0)).toString(16).padStart(2, "0")).join("");
const toRgb = (v, key) => {
  const h = typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v.trim()) ? v.trim() : COLOR_DEFAULTS[key];
  return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
};
// fabric_opacity: 100 = blackout (default), lower lets the window show through the fabric.
// frosted_glass: % of the window, from the bottom, with frosted foil on the glass (0 = none).
const frostedPct = (card, room) => {
  const v = room.frosted_glass !== undefined ? room.frosted_glass : card.frosted_glass;
  const n = Math.round(+v); return Number.isFinite(n) && n > 0 ? Math.min(90, n) : 0;
};
// mount: "inside" (in the window opening, the default) or "front" (in front of the frame, as wide as the headrail).
// A roller shutter, an awning and a skylight have their own place, and a curtain always hangs in front.
const mountFront = (card, room) => (room.mount !== undefined ? room.mount : card.mount) === "front"
  && !["shutter", "awning", "skylight"].includes(blindType(card, room));
const fabricOpacity = v => { const n = Math.round(+v); return Number.isFinite(n) ? Math.max(10, Math.min(100, n)) : 100; };
const STYLE_KEYS = [...COLOR_KEYS.map(([k]) => k), "fabric_opacity"];
const hasOwnStyle = o => STYLE_KEYS.some(k => o[k] !== undefined);
const colorStyle = (card, room) => COLOR_KEYS.map(([k, css]) => {
  const v = cssColor(room[k] !== undefined ? room[k] : card[k]);
  return v ? `${css}:${v};` : "";
}).join("") + (() => {
  const o = fabricOpacity(room.fabric_opacity !== undefined ? room.fabric_opacity : card.fabric_opacity);
  return o < 100 ? `--fabric-opacity:${o / 100};` : "";
})();

// The drops mask uses --wcc-drops-top/--wcc-drops-bottom; registered as percentages they can animate along with the fabric.
for (const name of ["--wcc-drops-top", "--wcc-drops-bottom"]) { try { CSS.registerProperty({ name, syntax: "<percentage>", inherits: false, initialValue: "0%" }); } catch (_) { /* already registered or not supported */ } }

// One stylesheet per kind of element (card, editor), parsed once and shared by every card on the
// dashboard, instead of a <style> copy parsed again by each card on each build. Old browsers get the copy.
const styleFor = (root, cls) => {
  if (cls._sheet === undefined) {
    try { const sh = new CSSStyleSheet(); sh.replaceSync(cls.css); cls._sheet = sh; } catch (e) { cls._sheet = null; }
  }
  if (!cls._sheet || !("adoptedStyleSheets" in root)) return `<style>${cls.css}</style>`;
  if (root.adoptedStyleSheets[0] !== cls._sheet) root.adoptedStyleSheets = [cls._sheet];
  return "";
};
// A top rail that is (nearly) all the way up sits right against the headrail, over the top of the
// frame, the way the real one does: it rises by the frame's top edge over the first few percent.
const topRail = t => t >= 3 ? `${t}%` : `calc(${t}% - ${((3 - t) / 3).toFixed(3)} * (var(--frame-top,4px) - 1px))`;
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));

class WindowCoverCard extends HTMLElement {
  static getConfigElement() { return document.createElement("window-cover-card-pro-editor"); }

  static getStubConfig(hass) {
    const covers = Object.keys((hass && hass.states) || {}).filter(e => e.startsWith("cover."));
    const bottom = covers.find(e => /bottom/i.test(e)) || covers[0] || "cover.my_blind_bottom";
    const top = covers.find(e => /top/i.test(e) && e.replace(/top/i, "") === bottom.replace(/bottom/i, ""));
    return { rooms: [{ name: "Living room", bottom, ...(top ? { top } : {}) }] };
  }

  /** @param {CardConfig} config */
  setConfig(config) {
    const c = config;
    if (!c || !Array.isArray(c.rooms) || !c.rooms.length) {
      throw new Error("window-cover-card-pro: add at least one room under 'rooms'");
    }
    c.rooms.forEach((r, i) => {
      if (!r || !(r.bottom || r.top || r.tilt || (r.left_bottom && r.right_bottom) || (r.left_top && r.right_top))) throw new Error(`window-cover-card-pro: room ${i + 1} needs a 'bottom', 'top' or 'tilt' cover entity (or both 'left_bottom' and 'right_bottom', or both 'left_top' and 'right_top')`);
    });
    this._config = c;
    this._pending = {};
    // Top entities that report 100 = rail at the top of the window (e.g. MotionBlinds).
    this._invTop = new Set();
    c.rooms.forEach(r => {
      if (r.invert_top !== undefined ? !!r.invert_top : invertTopDefault(c)) [r.top, r.left_top, r.right_top].forEach(e => { if (e) this._invTop.add(e); });
    });
    this._drag = null;
    this._rooms = c.rooms.map(/** @returns {Room} */ (r, i) => {
      const split = !!((r.left_bottom && r.right_bottom) || (!r.left_bottom && !r.right_bottom && r.left_top && r.right_top));
      const panes = split
        ? [{ name: r.left_name, top: r.left_top, bottom: r.left_bottom }, { name: r.right_name, top: r.right_top, bottom: r.right_bottom }]
        : [{ top: r.top, bottom: r.bottom }];
      const side = r.door_side || "both";
      const doorPanes = !r.door || blindType(c, r) === "awning" ? [] : !split ? [0] : side === "left" ? [0] : side === "right" ? [1] : [0, 1]; // an awning is outside: no door check
      const curtain = SIDEWAYS.includes(blindType(c, r)), tiltish = TILTING.includes(blindType(c, r)), awning = blindType(c, r) === "awning";
      panes.forEach(p => { p.tiltish = tiltish; p.awning = awning; });
      // Only a tilt entity: the slats cover the whole window and only turn.
      const tiltStatic = tiltish && !hasBottom(r) && !hasTopRail(r) && !!r.tilt;
      const baseButtons = defaultButtons(c, r);
      const buttons = (Array.isArray(r.buttons) ? r.buttons : baseButtons).filter(Boolean);
      return { id: `r${i}`, cfg: r, split, topOnly: topOnly(r) || curtain, curtain, tiltish, tiltStatic, awning, facing: facingDeg(r.facing), batteries: [].concat(r.battery || []).filter(Boolean), curtainOpen: curtainOpen(c, r), label: r.name || "", panes, both: { top: r.top, bottom: r.bottom }, doorPanes, buttons, baseButtons, floor: r.floor || "" };
    });
    const ents = new Set();
    this._rooms.forEach(r => {
      if (r.cfg.door) ents.add(r.cfg.door);
      if (r.cfg.tilt) ents.add(r.cfg.tilt);
      r.batteries.forEach(b => ents.add(b));
      r.panes.concat([r.both]).forEach(p => { if (p.top) ents.add(p.top); if (p.bottom) ents.add(p.bottom); });
    });
    const facing = this._rooms.some(r => r.facing !== null);
    if (sunGlassOn(c) || facing) ents.add("sun.sun");
    if (c.weather && (sunGlassOn(c) || dropsOn(c) || facing)) ents.add(c.weather);
    this._ents = [...ents];
    this._single = this._rooms.length === 1;
    this._header = c.show_header !== undefined ? !!c.show_header : !this._single;
    this._built = false;
    if (this._hass) { this._build(); this._update(); }
  }

  set hass(hass) {
    const old = this._hass;
    this._hass = hass;
    if (!this._config) return;
    if (!this._built || !old) { this._build(); this._update(); return; }
    // Home Assistant hands every card a new hass on every state change in the house. Stop here, as
    // cheaply as possible, unless the language or one of this card's own entities changed.
    const lang = old.language !== hass.language;
    if (!lang && !this._ents.some(e => old.states[e] !== hass.states[e])) return;
    if (lang || this._tiltSig() !== this._sig) { this._build(); this._update(); return; }
    this._update();
  }

  // Stop timers and the resize observer when the card leaves the page (e.g. switching dashboards).
  disconnectedCallback() {
    this._drag = null;
    this._flushKeys(); // a position you were still choosing with the keys still goes out
    clearTimeout(this._wakeTimer); this._wakeAt = 0;
    // The DOM stays as it is until the card comes back, so clear what a timer or a pointer would have cleared.
    Object.keys(this).filter(k => k.startsWith("_mt")).forEach(k => clearTimeout(this[k]));
    if (this.shadowRoot) {
      this.shadowRoot.querySelectorAll("[data-msg],[data-house-msg]").forEach(el => { el.textContent = ""; });
      this.shadowRoot.querySelectorAll(".dragging").forEach(el => el.classList.remove("dragging"));
    }
    if (this._ro) { this._ro.disconnect(); this._ro = null; }
    if (this._outside) document.removeEventListener("click", this._outside, true);
  }
  connectedCallback() {
    // Close the ⋯ menu on a click anywhere outside the card.
    this._outside = this._outside || (e => {
      if (e.composedPath().includes(this)) return;
      const mn = this.shadowRoot && this.shadowRoot.querySelector(".menu"); if (mn) mn.hidden = true;
    });
    document.addEventListener("click", this._outside, true);
    // Back on the page (e.g. switching dashboards): the DOM is still there, so only watch its size
    // again and bring the positions up to date, instead of building the whole card again.
    if (this._built && this._hass) { this._observe(); this._update(); }
  }

  _tiltSig() { return this._rooms.map(r => this._tiltOnly(r) ? 1 : 0).join(""); }
  getCardSize() { return this._single ? 5 : 3 + this._rooms.length * 4; }
  getGridOptions() { return this._single ? { columns: 12, min_columns: 6 } : { columns: "full" }; }

  // ---------- text ----------
  get _t() {
    const lang = String(this._config.language || (this._hass && ((this._hass.locale && this._hass.locale.language) || this._hass.language)) || "en");
    return CARD_STRINGS[lang.slice(0, 2)] || CARD_STRINGS.en;
  }
  _label(name) {
    if (typeof name === "string" && name.startsWith("@")) return this._t[name.slice(1)] || name.slice(1);
    return name || "";
  }

  // ---------- layout ----------
  _build() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    const c = this._config, t = this._t;
    // Slats that only turn get Open/Stop/Close for the tilt. A cover can report that only once it is
    // available (e.g. after a restart), so set_hass rebuilds when this changes (see _tiltSig).
    this._rooms.forEach(r => { if (!Array.isArray(r.cfg.buttons)) r.buttons = this._tiltOnly(r) ? TILT_BUTTONS : r.baseButtons; });
    this._sig = this._tiltSig();
    const grip = (rid, tg, w) => `<div class="grip" data-grip="${rid}|${tg}|${w}" role="slider" tabindex="0" aria-label="${w === "t" ? t.topRail : t.bottomRail}"><span></span><b></b></div>`;
    const frame = (r, tg, wd, ht = 124) => {
      const k = r.cfg, panesW = r.split ? null : windowPanes(c, r.cfg), fp = frostedPct(c, r.cfg), vents = r.split ? null : ventPanes(c, r.cfg),
        frost = fp ? `<div class="frost" style="height:${fp}%"></div>` : "",
        cords = lookOn(c, k, "cords"), head = lookOn(c, k, "headrail"), simple = frameStyle(c, k) === "simple", type = blindType(c, k),
        wall = lookOn(c, k, "wall") && type !== "skylight";
      // A piece of wall around the window. Inside the opening the headrail sits between the reveals;
      // in front of the frame the blind hangs on the wall, over the reveals.
      const ceil = wall && lookOn(c, k, "to_ceiling"), floor = wall && lookOn(c, k, "to_floor");
      const onWall = (html, fr, hd, w) => !wall ? html : `<div class="wall ${fr ? "front" : "inside"}${ceil ? " to-ceiling" : ""}${floor ? " to-floor" : ""}">${ceil ? `<div class="wall-ceiling"></div>` : ""}${floor ? `<div class="wall-floor"></div>` : ""}<div class="reveal" style="width:${w + 18}px"></div>${html}</div>`;
      const idx = tg === "all" ? r.panes.map((_, i) => i) : [+tg];
      if (r.curtain) {
        // A curtain hangs in front of the window from a rod; its panels and a handle on their inner edge.
        const n = idx.length, co = r.curtainOpen;
        let h = idx.map(i => `<div class="pane">${frost}<div class="drops"></div>${glass(panesW, simple, vents)}</div>`).join("");
        h += idx.map((i, j) => {
          const box = `left:calc(${j} * (100% - ${(n - 1) * 4}px) / ${n} + ${j * 4}px);width:calc((100% - ${(n - 1) * 4}px) / ${n})`;
          const panels = (co === "center" ? ["l", "r"] : [co === "left" ? "l" : "r"]).map(sd => `<div class="curtain-panel side-${sd} ${type}" data-curtain="${r.id}|${tg}|${i}|${sd}"></div>`).join("");
          return `<div class="curtain-box" style="${box}">${panels}</div>`;
        }).join("");
        h += `<div class="grip grip-x" data-grip="${r.id}|${tg}|b" role="slider" tabindex="0" aria-label="${esc(t.curtain)}"><b></b></div>`;
        return onWall(`${head ? `<div class="headrail ${type}" style="width:${wd + (type === "curtain" ? 14 : 10)}px"></div>` : ""}<div class="frame${simple ? " simple" : ""}${type === "skylight" ? " skylight" : ""}" data-frame="${r.id}|${tg}" style="width:${wd}px${ht !== 124 ? `;height:${ht}px` : ""}">${h}</div>${lookOn(c, k, "sill") ? `<div class="sill${simple ? " simple" : ""}${type === "skylight" ? " skylight" : ""}" style="width:${wd + (simple ? 12 : 16)}px"></div>` : ""}`, false, head, wd);
      }
      const hasTop = tg === "all" ? !!(r.both.top || r.panes.some(p => p.top)) : !!r.panes[+tg].top;
      // The blind itself: its fabric and, in the Both window of two blinds, a rail per blind.
      const blind = i => `<div class="fabric ${type}${lookOn(c, k, "pleats") ? " pleats" : ""}" data-fabric="${r.id}|${tg}|${i}"></div>${tg === "all" && r.split ? `<div class="rail" data-rail="${r.id}|${i}|t"></div><div class="rail" data-rail="${r.id}|${i}|b"></div>` : ""}`;
      const front = mountFront(c, k), n = idx.length, layer = front || !["shutter", "awning", "skylight"].includes(type);
      const part = j => `left:calc(${j} * (100% - ${(n - 1) * 4}px) / ${n} + ${j * 4}px);width:calc((100% - ${(n - 1) * 4}px) / ${n})`;
      // Inside the opening the blind hangs in each pane; in front of the frame it hangs over the whole frame.
      let h = idx.map(i => `<div class="pane${type === "shutter" || type === "awning" ? " outside" : ""}">${frost}<div class="drops"></div>${glass(panesW, simple, vents)}${layer ? "" : blind(i)}</div>`).join("");
      // The blind hangs as one piece over the frame, as wide as its headrail: inside the opening it covers
      // the frame, in front of the frame it also covers the reveals and a strip of wall.
      if (layer) h += `<div class="blind-layer ${front ? "front-blind" : "inside-blind"}">${idx.map((i, j) => `<div class="front-part" style="${part(j)}">${blind(i)}</div>`).join("")}`;
      const hasBot = tg === "all" ? !!(r.both.bottom || r.panes.some(p => p.bottom)) : !!r.panes[+tg].bottom;
      // When the top rail is at the top, the fabric also covers the top of the frame, up to the headrail.
      // (A roller shutter hangs outside, behind the frame, so it never covers the frame.)
      if (type !== "shutter") h += idx.map((i, j) => `<div class="fabric-top fabric ${type}${lookOn(c, k, "pleats") ? " pleats" : ""}" data-fabric-top="${r.id}|${tg}|${i}" hidden style="${part(j)}"></div>`).join("");
      // Cords hang from the headrail, over the top of the frame, to halfway the window.
      if (cords) h += idx.map((i, j) => `<div class="cords" style="${part(j)}"><i class="cord left"></i><i class="cord right"></i><i class="weight left"></i><i class="weight right"></i></div>`).join("");
      if (layer) h += `</div>`; // the fabric top and the cords are part of the blind in front of the frame
      h += (hasTop ? grip(r.id, tg, "t") : "") + (hasBot ? grip(r.id, tg, "b") : "");
      const hw = front ? wd + 20 : layer ? wd + (simple ? 4 : 8) : wd + 10; // the frame is wd wide plus its border
      return onWall(`${head ? `<div class="headrail ${type}" style="width:${hw}px"></div>` : ""}<div class="frame${simple ? " simple" : ""}${layer ? (front ? " mount-front" : " mount-inside") : ""}${type === "skylight" ? " skylight" : ""}" data-frame="${r.id}|${tg}" style="width:${wd}px${ht !== 124 ? `;height:${ht}px` : ""}">${h}</div>${lookOn(c, k, "sill") ? `<div class="sill${simple ? " simple" : ""}${type === "skylight" ? " skylight" : ""}" style="width:${wd + (simple ? 12 : 16)}px"></div>` : ""}`, front, head, wd);
    };
    const room = r => {
      const k = r.cfg, size = windowSize(windowRatio(c, k), r.split);
      // With a window_ratio, the Left/Right windows of a split room get their own row below.
      const wide = !!(r.split && windowRatio(c, k));
      const minis = !r.split ? "" : (wide ? `<div class="mini-row">` : `<div class="divider"></div>`) + r.panes.map((p, i) => `<div class="column">${frame(r, String(i), size.mini, size.h)}<div class="label">${esc(p.name || (i ? t.right : t.left))}</div></div>`).join("") + (wide ? "</div>" : "");
      const btns = r.buttons.map((b, i) => `<button class="btn" data-btn="${r.id}|${i}"><ha-icon icon="${esc(b.icon || "mdi:blinds")}"></ha-icon><span>${esc(this._label(b.name))}</span></button>`).join("");
      const cs = colorStyle(c, k);
      return `<ha-card class="room" data-room="${r.id}"${cs ? ` style="${esc(cs)}"` : ""}>
        <div class="head"><div class="icon"><ha-icon icon="${esc(k.icon || "mdi:blinds-horizontal")}"></ha-icon></div>
          <div class="title"><div class="name">${esc(this._roomName(r))}</div><div class="state" data-state="${r.id}"></div></div>
          <span class="pill" data-door="${r.id}" hidden><ha-icon icon="mdi:door-open"></ha-icon><span>${esc(t.doorOpen)}</span></span>
          ${r.facing !== null ? `<span class="pill sun" data-sun="${r.id}" hidden><ha-icon icon="mdi:weather-sunny"></ha-icon>${esc(t.sunOn)}</span>` : ""}
          ${r.batteries.length ? `<span class="pill battery" data-battery="${r.id}" hidden><ha-icon icon="mdi:battery-alert-variant-outline"></ha-icon><span></span></span>` : ""}</div>
        <div class="window${wide ? " wrap" : ""}"><div class="column">${frame(r, "all", size.w, size.h)}${r.split ? `<div class="label">${esc(t.both)}</div>` : ""}</div>${minis}</div>
        ${TILTING.includes(blindType(c, k)) ? `<div class="tilt" data-tilt-row="${r.id}" hidden><ha-icon icon="mdi:blinds-horizontal"></ha-icon><input type="range" min="0" max="100" step="5" data-tilt="${r.id}" aria-label="${esc(t.tilt)}"><span data-tilt-value="${r.id}"></span></div>` : ""}
        ${btns ? `<div class="buttons">${btns}</div>` : ""}
        ${k.tilt && !TILTING.includes(blindType(c, k)) ? `<div class="msg">${esc(t.tiltIgnored)}</div>` : ""}
        <div class="msg" data-msg="${r.id}"></div>
      </ha-card>`;
    };
    const menu = (c.menu || []).map((m, i) => `<button class="menu-item" data-menu-item="${i}"><ha-icon icon="${esc(m.icon || "mdi:play")}"></ha-icon>${esc(m.name || m.entity)}</button>`).join("");
    const header = !this._header ? "" : `
      <ha-card class="house">
        <div class="icon"><ha-icon icon="${esc(c.icon || "mdi:home")}"></ha-icon></div>
        <div class="title"><div class="name">${esc(c.title || t.house)}</div><div class="state" data-house></div></div>
        ${c.all_up || c.all_down ? `<div class="buttons house-buttons">
          ${c.all_up ? `<button class="btn" data-all="up"><ha-icon icon="mdi:arrow-collapse-up"></ha-icon><span>${esc(t.allUp)}</span></button>` : ""}
          ${c.all_down ? `<button class="btn" data-all="down"><ha-icon icon="mdi:arrow-collapse-down"></ha-icon><span>${esc(t.allDown)}</span></button>` : ""}
        </div>` : ""}
        ${menu ? `<div class="menu-wrap"><button class="dots" data-menu aria-label="${esc(t.more)}"><ha-icon icon="mdi:dots-horizontal"></ha-icon></button><div class="menu" hidden>${menu}</div></div>` : ""}
      </ha-card>
      <div class="msg house-msg" data-house-msg></div>`;
    const floors = [];
    this._rooms.forEach(r => { let f = floors.find(x => x.name === r.floor); if (!f) floors.push(f = { name: r.floor, icon: r.cfg.floor_icon, rooms: [] }); f.rooms.push(r); });
    this.shadowRoot.innerHTML = `${styleFor(this.shadowRoot, WindowCoverCard)}${header}
      ${floors.map(f => `${f.name ? `<div class="floor"><ha-icon icon="${esc(f.icon || "mdi:stairs")}"></ha-icon>${esc(f.name)}</div>` : ""}
        <div class="rooms${this._single ? " single" : ""}">${f.rooms.map(room).join("")}</div>`).join("")}`;
    // Listeners only once: Home Assistant may call setConfig again (e.g. while editing),
    // and duplicate listeners would send every command twice.
    if (!this._bound) { this._bind(); this._bound = true; }
    this._observe();
    this._built = true;
  }
  // Hide button icons when the card is too narrow to show the full text (e.g. 4 buttons on a phone).
  _observe() {
    if (this._ro) this._ro.disconnect();
    this._ro = new ResizeObserver(list => list.forEach(en => {
      const n = en.target.querySelectorAll(".buttons .btn").length;
      en.target.classList.toggle("narrow", en.contentRect.width < n * 86);
    }));
    this.shadowRoot.querySelectorAll(".room").forEach(el => this._ro.observe(el));
  }

  _bind() {
    const root = this.shadowRoot;
    root.addEventListener("click", e => this._onClick(e));
    root.addEventListener("pointerdown", e => this._onDown(e));
    root.addEventListener("pointermove", e => this._onMove(e));
    root.addEventListener("pointerup", e => this._onUp(e));
    root.addEventListener("pointercancel", e => this._onUp(e, true));
    root.addEventListener("keydown", e => this._onKey(e));
    // Tilt slider: preview while sliding, send when let go.
    root.addEventListener("input", e => {
      const el = /** @type {HTMLInputElement} */ (e.target);
      const id = el.dataset && el.dataset.tilt; if (!id) return;
      root.querySelectorAll(`[data-fabric^="${id}|"],[data-fabric-top^="${id}|"],[data-curtain^="${id}|"]`).forEach(f => f.style.setProperty("--open", String(+el.value / 100)));
      const tv = root.querySelector(`[data-tilt-value="${id}"]`); if (tv) tv.textContent = `${el.value}%`;
    });
    root.addEventListener("change", e => {
      const el = /** @type {HTMLInputElement} */ (e.target);
      const id = el.dataset && el.dataset.tilt; if (!id) return;
      const r = this._rooms.find(x => x.id === id); if (!r) return;
      this._tiltEnts(r).forEach(ent => this._call("cover", "set_cover_tilt_position", { entity_id: ent, tilt_position: +el.value }));
      el.blur();
    });
  }

  // ---------- state ----------
  _roomName(r) { const k = r.cfg; return k.name || this._friendly(k.bottom || k.left_bottom || k.top || k.left_top || k.tilt); }
  _friendly(e) { const s = this._hass && this._hass.states[e]; return (s && s.attributes.friendly_name) || e || ""; }
  _pos(e) {
    if (!e) return null;
    const p = this._pending[e];
    const s = this._hass && this._hass.states[e];
    const cur = s && typeof s.attributes.current_position === "number" ? s.attributes.current_position : null;
    if (p) {
      if (Date.now() > p.until || (cur !== null && Math.abs(cur - p.pos) <= 3)) delete this._pending[e];
      else return p.pos;
    }
    return cur;
  }
  // Top rail position in the card's scale (0 = rail at the top), for an entity's own value and back.
  _topIn(e) { const v = this._pos(e); return v === null || !this._invTop.has(e) ? v : 100 - v; }
  _topOut(e, v) { return this._invTop.has(e) ? 100 - v : v; }
  /** @param {Pane} p @returns {Pos|null} in % from the top of the window, or null when unknown */
  _pane(p) {
    if (p.tiltish && p.bottom && this._noPosition(p.bottom)) return { t: 0, b: 100 }; // slats that only tilt
    const top = p.top ? this._topIn(p.top) : 0;
    if (!p.bottom) return top === null ? null : { t: Math.min(top, 99), b: 100 }; // top-down blind: fabric fixed at the bottom
    const bot = this._pos(p.bottom);
    if (top === null || bot === null) return null;
    if (p.awning) return { t: top, b: Math.max(top + 1, bot) }; // an awning: 100 = extended, all the way down
    return { t: top, b: Math.max(top + 1, 100 - bot) };
  }
  // The door: "open", "unknown" (sensor missing, unavailable or unknown) or "" (closed / no door).
  // An unknown door counts as open, so a blind never goes down in front of a door we can't see.
  _door(r) {
    if (!r.cfg.door || !this._hass) return "";
    const d = this._hass.states[r.cfg.door];
    if (!d || d.state === "unavailable" || d.state === "unknown") return "unknown";
    return d.state === "on" || d.state === "open" ? "open" : "";
  }
  _doorOpen(r) { return !!this._door(r); }
  _doorMsg(r) { return this._door(r) === "unknown" ? this._t.doorUnknownBlocked : this._t.doorBlocked; }
  // A blind counts as moving while it reports opening/closing AND has sent an update in the last
  // MOVING_MS. Some integrations (e.g. MotionBlinds via Matter) leave a blind on "closing" long
  // after it stopped; without the time limit the card would say "Moving…" until the next command.
  _moving(r) {
    const now = Date.now();
    let left = 0;
    const moving = r.panes.concat([r.both]).some(p => [p.top, p.bottom].some(e => {
      const s = e && this._hass.states[e];
      if (!s || (s.state !== "opening" && s.state !== "closing")) return false;
      const since = now - Date.parse(s.last_updated);
      if (!(since < MOVING_MS)) return false; // also catches a missing or invalid timestamp
      left = Math.max(left, MOVING_MS - since);
      return true;
    }));
    if (moving) this._wake(left);
    return moving;
  }
  // Redraw once the "moving" window runs out, as no state change may come to trigger it.
  _wake(ms) {
    if (!this.isConnected) return;
    const at = Date.now() + ms;
    if (this._wakeAt && this._wakeAt <= at) return;
    clearTimeout(this._wakeTimer);
    this._wakeAt = at;
    this._wakeTimer = setTimeout(() => { this._wakeAt = 0; this._update(); }, ms + 250);
  }
  _status(r, ps) {
    const t = this._t;
    const missing = r.panes.concat([r.both]).flatMap(p => [p.top, p.bottom]).concat(r.tiltish ? r.cfg.tilt : []).find(e => e && !this._hass.states[e]);
    if (missing) return t.missing(missing);
    if (ps.some(x => !x)) return t.unknown;
    if (this._tiltOnly(r)) {
      const v = this._tiltOf(this._tiltEnts(r)[0]);
      return v === null ? t.unknown : v <= 3 ? t.slatsClosed : v >= 97 ? t.slatsOpen : t.slatsPct(Math.round(v));
    }
    if (this._moving(r)) return t.moving;
    if (ps.some(x => Math.abs(x.t - ps[0].t) > 4 || Math.abs(x.b - ps[0].b) > 4)) return t.differ;
    const cov = Math.round(ps[0].b - ps[0].t);
    if (r.awning) return cov <= 3 ? t.isRetracted : cov >= 97 ? t.isExtended : t.extendedPct(cov);
    if (ps[0].t <= 3 && cov >= 88) return r.topOnly ? t.isClosed : t.isDown;
    if (cov <= 12) return r.topOnly ? t.isOpen : t.isUp;
    return t.covered(cov);
  }
  // Is the sun shining on this window? Sun above the horizon, within 80° of where the window faces, and no clouds.
  _sunOn(r) {
    if (r.facing === null || !this._hass) return false;
    const sun = this._hass.states["sun.sun"], a = sun && sun.attributes;
    if (!a || !(+a.elevation > 2) || !Number.isFinite(+a.azimuth)) return false;
    const wx = this._config.weather && this._hass.states[this._config.weather];
    if (wx && NO_SUN.includes(wx.state)) return false;
    const diff = Math.abs(((+a.azimuth - r.facing) % 360 + 540) % 360 - 180);
    return diff < 80;
  }
  // The lowest battery of the room as text ("15%" or "Battery low"), or null when all are fine.
  _batteryLow(r) {
    let low = null, pct = Infinity;
    r.batteries.forEach(e => {
      const s = this._hass.states[e]; if (!s) return;
      if (e.startsWith("binary_sensor.")) { if (s.state === "on" && low === null) low = this._t.batteryLow; return; }
      const v = parseFloat(s.state);
      if (Number.isFinite(v) && v <= batteryLow(this._config) && v < pct) { pct = v; low = `${Math.round(v)}%`; }
    });
    return low;
  }
  // Seconds for a full move while a position we sent is on its way (travel_time), or 0.
  _travelDur(r) {
    const tt = travelTime(this._config); if (!tt) return 0;
    const ents = r.panes.flatMap(p => [p.top, p.bottom]).filter(Boolean);
    return ents.some(e => this._pending[e] && Date.now() <= this._pending[e].until) ? tt : 0;
  }
  // Set an element's transition time for this change: travel speed while a sent position is on its way, else quick.
  _ease(el, vals, slow) {
    const prev = el._vals; el._vals = vals;
    if (!prev || this._drag) return;
    const delta = Math.max(0, ...vals.map((v, i) => Math.abs(v - (prev[i] === undefined ? v : prev[i]))));
    if (delta <= 0.5) return; // nothing moves: leave a glide that is under way alone
    el.style.transitionDuration = slow ? `${Math.max(0.45, slow * delta / 100).toFixed(2)}s` : "";
  }
  _say(rid, text) {
    const el = this.shadowRoot.querySelector(rid === "house" ? "[data-house-msg]" : `[data-msg="${rid}"]`);
    if (el) el.textContent = text;
    clearTimeout(this["_mt" + rid]);
    this["_mt" + rid] = setTimeout(() => { if (el) el.textContent = ""; }, 7000);
  }

  // ---------- drawing ----------
  _update() {
    if (!this._hass || !this.shadowRoot || !this._built) return;
    const root = this.shadowRoot, t = this._t;
    let down = 0; const open = [];
    const sun = sunGlassOn(this._config) && this._hass.states["sun.sun"];
    const wx = this._config.weather && this._hass.states[this._config.weather];
    const glass = sun && sun.attributes && sun.attributes.elevation !== undefined ? glassColor(+sun.attributes.elevation, wx && wx.state) : "";
    const drops = dropsOn(this._config) && wx ? DROPS[WEATHER_DROPS[wx.state]] || "none" : "none";
    this._rooms.forEach(r => {
      const tl = root.querySelector(`[data-tilt-row="${r.id}"]`);
      if (tl) {
        const tilt = this._tiltOf(this._tiltEnts(r)[0]);
        tl.hidden = tilt === null;
        const inp = /** @type {HTMLInputElement} */ (tl.querySelector("input"));
        if (tilt !== null && root.activeElement !== inp) { inp.value = String(tilt); tl.querySelector("[data-tilt-value]").textContent = `${Math.round(tilt)}%`; }
        root.querySelectorAll(`[data-fabric^="${r.id}|"],[data-fabric-top^="${r.id}|"],[data-curtain^="${r.id}|"]`).forEach(f => {
          const pane = r.panes[+(f.dataset.fabric || f.dataset.fabricTop || f.dataset.curtain).split("|")[2]];
          const v = this._tiltOf(r.cfg.tilt || (pane && pane.bottom) || r.both.bottom);
          f.style.setProperty("--open", String((v === null ? 0 : v) / 100));
        });
      }
      const card = root.querySelector(`[data-room="${r.id}"]`);
      if (card) { card.style.setProperty("--drops", drops); if (glass) { card.style.setProperty("--glass", glass); card.style.setProperty("--frost", frostColor(glass)); } }
      const live = (this._drag && this._drag.r === r && this._drag) || (this._kb && this._kb.d.r === r && this._kb.d);
      const ps = r.panes.map((p, i) => (live && live.vals[i]) || this._pane(p));
      const st = this._status(r, ps);
      if (st === t.isDown || st === t.isClosed || st === t.slatsClosed) down++;
      const door = this._doorOpen(r);
      if (this._door(r) === "open") open.push(this._roomName(r));
      const eq = !ps.some(x => !x || Math.abs(x.t - ps[0].t) > 4 || Math.abs(x.b - ps[0].b) > 4);
      const slow = this._travelDur(r);
      root.querySelectorAll(`[data-fabric^="${r.id}|"]`).forEach(f => {
        const x = ps[+f.dataset.fabric.split("|")[2]];
        this._ease(f, x ? [x.t, x.b] : [0, 0], slow);
        f.style.top = (x ? x.t : 0) + "%"; f.style.height = (x ? x.b - x.t : 0) + "%";
        const fx = root.querySelector(`[data-fabric-top="${f.dataset.fabric}"]`);
        if (fx) fx.hidden = !(x && x.t <= 0.5 && x.b > x.t);
        // Drops sit on the outside of the glass: hide them where the fabric covers the window.
        // In a blind layer over the frame, part j of the layer hangs over pane j.
        const part = f.closest(".front-part"), fr = f.closest(".frame");
        const d = part && fr ? (fr.querySelectorAll(":scope > .pane")[[...part.parentElement.children].indexOf(part)] || fr).querySelector(".drops") : f.parentElement.querySelector(".drops");
        if (d) {
          const t0 = x ? x.t : 0, b0 = x ? x.b : 0;
          // --wcc-drops-top/--wcc-drops-bottom animate with the fabric (registered below), so the drops don't vanish before the fabric arrives.
          d.style.setProperty("--wcc-drops-top", `${b0 > t0 ? t0 : 0}%`); d.style.setProperty("--wcc-drops-bottom", `${b0 > t0 ? b0 : 0}%`);
        }
      });
      root.querySelectorAll(`[data-rail^="${r.id}|"]`).forEach(l => {
        const [, i, w] = l.dataset.rail.split("|"); const x = ps[+i];
        l.hidden = eq || !x || (w === "b" && !r.panes[+i].bottom); // no bottom rail on a top-down blind
        if (x) { this._ease(l, [x.t, x.b], slow); l.style.top = w === "t" ? topRail(x.t) : `calc(${x.b}% - 3px)`; }
      });
      if (r.curtain) root.querySelectorAll(`[data-curtain^="${r.id}|"]`).forEach(el => {
        const x = ps[+el.dataset.curtain.split("|")[2]]; const c = x ? x.b : 0; // % of the window that is closed
        this._ease(el, [c], slow);
        el.style.width = `${Math.max(6, r.curtainOpen === "center" ? c / 2 : c)}%`;
      });
      root.querySelectorAll(`[data-grip^="${r.id}|"]`).forEach(g => {
        const [, tg, w] = g.dataset.grip.split("|");
        const sel = (tg === "all" ? ps : [ps[+tg]]).filter(Boolean);
        g.hidden = this._tiltOnly(r); // nothing to drag when the slats only turn
        if (!sel.length || g.hidden) return;
        this._ease(g, sel.map(x => [x.t, x.b]).flat(), slow);
        if (r.curtain) {
          const c = Math.max(...sel.map(x => x.b)), co = r.curtainOpen;
          g.style.left = `${Math.max(3, co === "center" ? c / 2 : co === "left" ? c : 100 - c)}%`;
          g.classList.toggle("dim", tg === "all" && !eq);
          g.setAttribute("aria-valuenow", String(Math.round(100 - c)));
          return;
        }
        const v = w === "t" ? Math.min(...sel.map(x => x.t)) : Math.max(...sel.map(x => x.b));
        g.style.top = w === "t" ? topRail(v) : v + "%"; g.classList.toggle("dim", tg === "all" && !eq);
        g.setAttribute("aria-valuenow", String(Math.round(w === "t" ? v : 100 - v)));
      });
      const stEl = root.querySelector(`[data-state="${r.id}"]`);
      if (stEl && !(this._drag && this._drag.r === r)) stEl.textContent = st;
      const pill = root.querySelector(`[data-door="${r.id}"]`);
      if (pill) {
        pill.hidden = !door;
        const unk = this._door(r) === "unknown";
        pill.querySelector("span").textContent = unk ? t.doorUnknown : t.doorOpen;
        pill.querySelector("ha-icon").setAttribute("icon", unk ? "mdi:door-closed-lock" : "mdi:door-open");
      }
      const sunEl = root.querySelector(`[data-sun="${r.id}"]`), sunny = this._sunOn(r);
      if (sunEl) sunEl.hidden = !sunny;
      if (card) card.classList.toggle("sunny", sunny);
      const bat = root.querySelector(`[data-battery="${r.id}"]`);
      if (bat) { const low = this._batteryLow(r); bat.hidden = low === null; if (low !== null) bat.querySelector("span").textContent = low; }
      root.querySelectorAll(`[data-btn^="${r.id}|"]`).forEach(b => {
        const k = r.buttons[+b.dataset.btn.split("|")[1]];
        const lock = door && this._buttonLowers(r, k);
        b.classList.toggle("lock", lock);
        b.querySelector("ha-icon").setAttribute("icon", lock ? "mdi:lock" : (k.icon || "mdi:blinds"));
      });
    });
    // A sent position the blind never reaches: redraw when it expires, as no state change may come.
    Object.keys(this._pending).forEach(e => { if (Date.now() > this._pending[e].until) delete this._pending[e]; });
    const until = Object.values(this._pending).map(p => p.until);
    if (until.length) this._wake(Math.max(0, Math.min(...until) - Date.now()));
    const house = root.querySelector("[data-house]");
    if (house) house.textContent = t.roomsDown(down, this._rooms.length) + (open.length ? ` · ${t.doorOpenList(open.join(", "))}` : "");
  }

  // ---------- actions ----------
  _call(domain, service, data) {
    if (this._config.debug) console.info("window-cover-card-pro", domain, service, data);
    // If Home Assistant refuses the command (it shows its own message), forget the position we
    // asked for, so the card goes back to what the blind really reports.
    return Promise.resolve(this._hass.callService(domain, service, data)).catch(err => {
      [].concat((data && data.entity_id) || []).forEach(e => {
        delete this._pending[e];
        // A group for both blinds: the position was remembered for each blind.
        this._rooms.forEach(r => ["top", "bottom"].forEach(k => { if (r.both[k] === e) r.panes.forEach(p => delete this._pending[p[k]]); }));
      });
      if (this._config.debug) console.warn("window-cover-card-pro", service, err);
      this._update();
    });
  }
  _flash(el) { el.classList.add("sent"); setTimeout(() => el.classList.remove("sent"), 1200); }
  _find(e, sel) { // walks composedPath, so clicks inside <ha-icon> (own shadow DOM) also count
    for (const n of e.composedPath()) { if (n === this.shadowRoot) break; if (n.matches && n.matches(sel)) return n; }
    return null;
  }
  _runEntity(entity, data) {
    if (!entity) return;
    const dom = entity.split(".")[0];
    if (dom === "automation") this._call("automation", "trigger", Object.assign({ entity_id: entity }, data || {}));
    else if (dom === "scene") this._call("scene", "turn_on", { entity_id: entity });
    else if (dom === "button" || dom === "input_button") this._call(dom, "press", { entity_id: entity });
    else this._call("script", "turn_on", Object.assign({ entity_id: entity }, data ? { variables: data } : {}));
  }
  // Does this button move a bottom rail down? Script/scene buttons say so with door_check: true.
  _buttonLowers(r, b) {
    if (b.door_check !== undefined) return !!b.door_check;
    if (!b.position || b.position.bottom === undefined || !r.doorPanes.length) return false;
    return r.doorPanes.some(i => { const cur = this._pos(r.panes[i].bottom); return cur === null || b.position.bottom < cur - 1; });
  }

  _onClick(e) {
    this._flushKeys(); // a button or a tap after the arrow keys: the keys' position goes out first
    const el = this._find(e, "[data-btn],[data-all],[data-menu],[data-menu-item]");
    const mn = this.shadowRoot.querySelector(".menu");
    if (!el) { if (mn) mn.hidden = true; this._tap(e); return; }
    const t = this._t;
    if (el.dataset.menu !== undefined) { mn.hidden = !mn.hidden; return; }
    if (el.dataset.menuItem !== undefined) {
      const m = this._config.menu[+el.dataset.menuItem]; mn.hidden = true;
      this._runEntity(m.entity, m.data);
      this._say("house", t.started(m.name || m.entity));
      return;
    }
    if (el.dataset.all) {
      const up = el.dataset.all === "up";
      // The card can't stop your script from lowering a blind in front of an open door. So with a door
      // open it asks for a second tap first, and hands the script those covers as `skip`, to leave out.
      const doors = up ? [] : this._rooms.filter(r => r.doorPanes.length && hasBottom(r.cfg) && this._doorOpen(r));
      if (doors.length && !(this._allSure > Date.now())) {
        this._allSure = Date.now() + 5000;
        this._say("house", t.confirmAllDown(doors.map(r => this._roomName(r)).join(", ")));
        return;
      }
      this._allSure = 0;
      const ent = up ? this._config.all_up : this._config.all_down;
      const skip = [...new Set(doors.flatMap(r => r.doorPanes.map(i => r.panes[i].bottom).concat(r.both.bottom)).filter(Boolean))];
      // Only a script takes variables; a scene, button or automation would refuse an unknown field.
      this._runEntity(ent, skip.length && String(ent).startsWith("script.") ? { skip } : undefined);
      this._flash(el);
      this._say("house", doors.length ? t.allDownDoor(doors.map(r => this._roomName(r)).join(", ")) : (up ? t.allGoingUp : t.allGoingDown));
      return;
    }
    const [rid, i] = el.dataset.btn.split("|");
    const r = this._rooms.find(x => x.id === rid); const b = r.buttons[+i];
    if (this._doorOpen(r) && this._buttonLowers(r, b)) { this._say(rid, this._doorMsg(r)); return; }
    if (b.action === "stop" && this._tiltOnly(r)) {
      this._tiltEnts(r).forEach(ent => this._call("cover", "stop_cover_tilt", { entity_id: ent }));
    } else if (b.action === "stop") {
      const ents = new Set(r.panes.concat([r.both]).flatMap(p => [p.top, p.bottom]).filter(Boolean));
      ents.forEach(ent => { delete this._pending[ent]; this._call("cover", "stop_cover", { entity_id: ent }); });
      this._update();
    } else if (b.tilt !== undefined) {
      this._tiltEnts(r).forEach(ent => this._call("cover", "set_cover_tilt_position", { entity_id: ent, tilt_position: +b.tilt }));
    } else if (b.position) {
      const tgt = this._targets(r), until = Date.now() + PENDING_MS;
      if (b.position.top !== undefined) tgt.top.forEach(ent => this._call("cover", "set_cover_position", { entity_id: ent, position: this._topOut(ent, +b.position.top) }));
      if (b.position.bottom !== undefined) tgt.bottom.forEach(ent => this._call("cover", "set_cover_position", { entity_id: ent, position: +b.position.bottom }));
      // Show the blinds moving to where we sent them (see travel_time).
      r.panes.forEach(p => {
        if (b.position.top !== undefined && p.top) this._pending[p.top] = { pos: this._topOut(p.top, +b.position.top), until };
        if (b.position.bottom !== undefined && p.bottom) this._pending[p.bottom] = { pos: +b.position.bottom, until };
      });
      this._update();
    } else {
      this._runEntity(b.script || b.entity, b.data);
    }
    this._flash(el);
  }
  // Tap the window: the nearest rail (or the curtain handle) moves to where you tapped (tap_to_move).
  _tap(e) {
    if (this._config.tap_to_move === false || this._find(e, "[data-grip]")) return;
    const fr = this._find(e, "[data-frame]"); if (!fr) return;
    const [rid, tg] = fr.dataset.frame.split("|");
    const r = this._rooms.find(x => x.id === rid); if (!r || this._tiltOnly(r)) return;
    const rails = [...fr.querySelectorAll("[data-grip]")].map(g => g.dataset.grip.split("|")[2]); if (!rails.length) return;
    const idx = tg === "all" ? r.panes.map((_, i) => i) : [+tg];
    const cur = r.panes.map(p => this._pane(p)); if (idx.some(i => !cur[i])) return;
    const rect = fr.getBoundingClientRect();
    let v, w;
    if (r.curtain) {
      const x = (e.clientX - rect.left) / rect.width * 100, co = r.curtainOpen;
      v = Math.round(co === "center" ? 2 * Math.min(x, 100 - x) : co === "left" ? x : 100 - x); w = "b";
    } else {
      v = Math.round((e.clientY - rect.top) / rect.height * 100);
      const top = Math.min(...idx.map(i => cur[i].t)), bot = Math.max(...idx.map(i => cur[i].b));
      w = rails.length === 1 ? rails[0] : Math.abs(v - top) <= Math.abs(v - bot) ? "t" : "b";
    }
    this._drag = { r, tg, w, idx, rect: null, start: cur.map(x => x && { ...x }), vals: cur.map(x => x && { ...x }), blocked: false };
    this._apply(Math.max(0, Math.min(100, v)));
    const d = this._drag; this._drag = null; this._send(d); this._update();
  }
  // Entities to move for the whole room: the "Both" group if given, otherwise each blind.
  // A cover that reports a tilt but no position: it can only turn its slats.
  _noPosition(ent) { return noPosition(this._hass, ent); }
  _tiltOnly(r) { return r.tiltStatic || (r.tiltish && !!r.both.bottom && this._noPosition(r.both.bottom)) || (r.tiltish && r.panes.every(p => p.bottom && this._noPosition(p.bottom))); }
  // Tilt (venetian blinds): the room's own `tilt` entity, or else the bottom covers.
  _tiltEnts(r) { return r.cfg.tilt ? [r.cfg.tilt] : this._targets(r).bottom.length ? this._targets(r).bottom : r.panes.map(p => p.bottom).filter(Boolean); }
  _tiltOf(ent) {
    const s = ent && this._hass.states[ent];
    const v = s && s.attributes ? s.attributes.current_tilt_position : undefined;
    return v === undefined || v === null || isNaN(+v) ? null : +v;
  }
  _targets(r) {
    const pick = key => r.both[key] ? [r.both[key]] : r.panes.map(p => p[key]).filter(Boolean);
    return { top: pick("top"), bottom: pick("bottom") };
  }

  _onDown(e) {
    const g = this._find(e, "[data-grip]"); if (!g) return;
    this._flushKeys();
    const [rid, tg, w] = g.dataset.grip.split("|");
    const r = this._rooms.find(x => x.id === rid);
    const idx = tg === "all" ? r.panes.map((_, i) => i) : [+tg];
    const cur = r.panes.map(p => this._pane(p));
    if (idx.some(i => !cur[i])) return;
    const fr = this.shadowRoot.querySelector(`[data-frame="${rid}|${tg}"]`);
    this._drag = { r, tg, w, idx, rect: fr.getBoundingClientRect(), start: cur.map(x => x && { ...x }), vals: cur.map(x => x && { ...x }), blocked: false };
    try { g.setPointerCapture(e.pointerId); } catch (_) { /* synthetic events without an active pointer */ }
    this.shadowRoot.querySelector(`[data-room="${rid}"]`).classList.add("dragging");
    e.preventDefault();
  }

  _apply(v) { // move the rail to v (% from the top) for the chosen blinds, respecting door and gap limits
    const d = this._drag, r = d.r;
    const door = this._doorOpen(r) ? r.doorPanes.filter(i => d.idx.includes(i)) : [];
    if (d.w === "t") {
      // Without a bottom rail there is nothing to keep a distance from: open as far as the Open button does.
      v = Math.max(0, Math.min(v, ...d.idx.map(i => r.panes[i].bottom ? d.vals[i].b - GAP : 99)));
      d.idx.forEach(i => { d.vals[i].t = v; });
    } else {
      v = Math.min(100, Math.max(v, ...d.idx.map(i => d.vals[i].t + GAP)));
      if (door.length) {
        const limit = Math.min(...door.map(i => d.start[i].b));
        if (v > limit) { v = limit; if (!d.blocked) { d.blocked = true; this._say(r.id, this._doorMsg(r)); } }
      }
      d.idx.forEach(i => { d.vals[i].b = v; });
    }
    return v;
  }

  _onMove(e) {
    const d = this._drag; if (!d) return;
    if (d.r.curtain) { // sideways: from the handle's x to how much of the window is closed
      const x = (e.clientX - d.rect.left) / d.rect.width * 100, co = d.r.curtainOpen;
      this._apply(Math.round(co === "center" ? 2 * Math.min(x, 100 - x) : co === "left" ? x : 100 - x));
    } else this._apply(Math.round((e.clientY - d.rect.top) / d.rect.height * 100));
    this._update();
    const t = this._t;
    const st = this.shadowRoot.querySelector(`[data-state="${d.r.id}"]`);
    const who = d.tg === "all" ? (d.r.split ? t.both : "") : (d.r.panes[+d.tg].name || (+d.tg ? t.right : t.left));
    const cov = Math.round(d.vals[d.idx[0]].b - d.vals[d.idx[0]].t);
    if (st) st.textContent = `${d.r.curtain ? t.curtain : d.w === "t" ? t.topRail : t.bottomRail}${who ? " · " + who.toLowerCase() : ""} · ${t.covered(cov)}`;
  }

  _onUp(e, cancel) {
    const d = this._drag; if (!d) return;
    this._drag = null;
    this.shadowRoot.querySelector(`[data-room="${d.r.id}"]`).classList.remove("dragging");
    if (!cancel) this._send(d);
    this._update();
  }

  _send(d) {
    const r = d.r, i0 = d.idx[0];
    const moved = d.idx.some(i => Math.abs(d.w === "t" ? d.vals[i].t - d.start[i].t : d.vals[i].b - d.start[i].b) >= 1);
    if (!moved) return;
    let pos;
    if (d.w === "t") pos = Math.round(d.vals[i0].t);
    else if (r.awning) pos = d.vals[i0].b <= Math.max(...d.idx.map(i => d.vals[i].t)) + GAP + 1 ? 0 : Math.round(d.vals[i0].b);
    else pos = d.vals[i0].b <= Math.max(...d.idx.map(i => d.vals[i].t)) + GAP + 1 ? 100 : Math.round(100 - d.vals[i0].b);
    const key = d.w === "t" ? "top" : "bottom";
    const lower = d.w === "b" && d.idx.some(i => d.vals[i].b > d.start[i].b + 0.5);
    if (lower && this._doorOpen(r) && r.doorPanes.some(i => d.idx.includes(i))) { this._say(r.id, this._doorMsg(r)); return; }
    const targets = d.tg === "all" ? this._targets(r)[key] : [r.panes[i0][key]].filter(Boolean);
    const out = ent => key === "top" ? this._topOut(ent, pos) : pos; // the entity's own scale
    targets.forEach(ent => this._call("cover", "set_cover_position", { entity_id: ent, position: out(ent) }));
    d.idx.forEach(i => { const ent = r.panes[i][key]; if (ent) this._pending[ent] = { pos: out(ent), until: Date.now() + PENDING_MS }; });
  }

  _onKey(e) {
    const t = e.composedPath()[0];
    if (!t.dataset || !t.dataset.grip) return;
    const [rid, tg, w] = t.dataset.grip.split("|");
    const r = this._rooms.find(x => x.id === rid); if (!r) return;
    // A curtain handle moves sideways: the arrow towards the closed side closes the curtain.
    const side = r.curtain ? (r.curtainOpen === "right" ? -5 : 5) : 0;
    const step = { ArrowUp: -5, ArrowDown: 5, PageUp: -20, PageDown: 20, Home: -100, End: 100, ArrowRight: side, ArrowLeft: -side }[e.key];
    if (!step) return;
    e.preventDefault();
    const idx = tg === "all" ? r.panes.map((_, i) => i) : [+tg];
    // Key presses on the same handle add up, and the blind gets one command once you stop pressing
    // (KEY_MS), not one per press: holding an arrow key would otherwise flood the motor with commands.
    const kb = this._kb && this._kb.grip === t.dataset.grip ? this._kb : null;
    if (kb) clearTimeout(kb.timer); else this._flushKeys();
    let d = kb && kb.d;
    if (!d) {
      const cur = r.panes.map(p => this._pane(p)); if (idx.some(i => !cur[i])) return;
      d = { r, tg, w, idx, rect: null, start: cur.map(x => x && { ...x }), vals: cur.map(x => x && { ...x }), blocked: false };
    }
    const cur = d.vals;
    // A fully raised bottom rail sits closer to the top rail than GAP: count from GAP, so a small step moves it.
    const base = w === "t" ? Math.min(...idx.map(i => cur[i].t)) : Math.max(...idx.map(i => Math.max(cur[i].b, cur[i].t + GAP)));
    this._drag = d;
    this._apply(base + step); // _apply keeps the rail inside the window, the gap and the door limit
    this._drag = null;
    this._kb = { grip: t.dataset.grip, d, timer: setTimeout(() => this._flushKeys(), KEY_MS) };
    this._update();
  }
  // Send what the arrow keys gathered.
  _flushKeys() {
    const kb = this._kb; if (!kb) return;
    clearTimeout(kb.timer); this._kb = null;
    this._send(kb.d); this._update();
  }
}

WindowCoverCard.css = `
:host{display:block;--glass:color-mix(in srgb,var(--primary-color,#03a9f4) 16%,var(--card-background-color,#fff));
  --fabric:var(--window-cover-fabric-color,color-mix(in srgb,#c8935a 40%,var(--card-background-color,#fff)));--frame:var(--window-cover-frame-color,color-mix(in srgb,var(--primary-text-color,#222) 42%,transparent));
  --rail:var(--window-cover-rail-color,color-mix(in srgb,var(--primary-text-color,#222) 72%,transparent));--soft:color-mix(in srgb,var(--primary-text-color,#222) 6%,transparent);
  --warn:var(--warning-color,#ffa600);
  --wall:var(--window-cover-wall-color,color-mix(in srgb,var(--card-background-color,#fff) 76%,#a39c90));
  /* A faint edge so dark rails and the headrail stay visible on a dark theme. */
  --edge:color-mix(in srgb,var(--primary-text-color,#222) 16%,transparent)}
ha-card{padding:14px 16px}
@media (max-width:480px){ha-card.room{padding:12px 10px}}
.house{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.icon{width:38px;height:38px;border-radius:50%;background:var(--soft);display:flex;align-items:center;justify-content:center;color:var(--secondary-text-color);flex:none;--mdc-icon-size:20px}
.title{flex:1;min-width:150px}.name{font-size:15px;font-weight:500;color:var(--primary-text-color)}
.house .title{min-width:120px}
.state{font-size:12px;color:var(--secondary-text-color);min-height:16px}
.head{display:flex;align-items:center;gap:10px}
.head .title{min-width:0}.head .name,.head .state{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
/* Narrow cards (e.g. three side by side on a phone): no icon, centred title, less padding. */
.room{container-type:inline-size}
@container (max-width:200px){.head .icon{display:none}.head{text-align:center}.head .name{font-size:14px}}
.pill{display:inline-flex;align-items:center;gap:4px;font-size:11px;padding:3px 8px;border-radius:8px;color:var(--warn);background:color-mix(in srgb,var(--warn) 16%,transparent);--mdc-icon-size:14px}
.pill[hidden],.rail[hidden],.menu[hidden]{display:none}
.floor{display:flex;align-items:center;gap:8px;margin:20px 4px 8px;font-size:16px;font-weight:500;color:var(--primary-text-color);--mdc-icon-size:20px}
.floor ha-icon{color:var(--secondary-text-color)}
.rooms{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(290px,100%),1fr));gap:12px}
.rooms>*{min-width:0}
.rooms.single{grid-template-columns:minmax(0,1fr)}
.window{display:flex;gap:12px;margin-top:14px;align-items:flex-start;justify-content:center}
.column{display:flex;flex-direction:column;align-items:center}
.divider{width:1px;align-self:stretch;background:var(--divider-color,rgba(0,0,0,.12));margin:0 2px}
/* Window: the frame with a sash per pane, a thin glazing bead and a sill. */
.frame{position:relative;height:124px;border:4px solid var(--frame);border-radius:2px;display:flex;gap:4px;background:var(--frame);touch-action:none;
  box-shadow:0 0 0 1px color-mix(in srgb,var(--frame) 78%,#000)}
.sash{position:absolute;inset:0;box-sizing:border-box;border:3px solid var(--frame);pointer-events:none;
  box-shadow:0 0 0 1px color-mix(in srgb,var(--frame) 82%,#000),inset 0 0 0 1px color-mix(in srgb,var(--frame) 68%,#000)}
.sill{height:5px;border-radius:1px 1px 2px 2px;background:var(--frame);margin-top:1px;box-shadow:0 2px 0 color-mix(in srgb,var(--frame) 72%,#000)}
.frame.simple{border-width:2px;border-radius:4px;gap:3px;box-shadow:none}
.sill.simple{height:4px;border-radius:2px;margin-top:3px;box-shadow:none}
.pane{position:relative;flex:1;background:var(--glass);overflow:hidden}
.drops{position:absolute;inset:0;background:var(--drops,none);background-size:60px 60px;pointer-events:none;transition:--wcc-drops-top .45s,--wcc-drops-bottom .45s;
  -webkit-mask-image:linear-gradient(to bottom,#000 var(--wcc-drops-top,0%),transparent var(--wcc-drops-top,0%),transparent var(--wcc-drops-bottom,0%),#000 var(--wcc-drops-bottom,0%));
  mask-image:linear-gradient(to bottom,#000 var(--wcc-drops-top,0%),transparent var(--wcc-drops-top,0%),transparent var(--wcc-drops-bottom,0%),#000 var(--wcc-drops-bottom,0%))}
.dragging .drops{transition:none}
.fabric{position:absolute;left:0;right:0;background:var(--fabric);opacity:var(--fabric-opacity,1);transition:top .45s,height .45s}
.fabric.pleats{background-image:repeating-linear-gradient(to bottom,transparent 0 3px,color-mix(in srgb,var(--rail) 14%,transparent) 3px 4px)}
.headrail{height:6px;border-radius:2px 2px 1px 1px;background:var(--rail);box-shadow:0 0 0 1px var(--edge);position:relative;z-index:1}
/* Roller blind: a round roll in a cassette. Roller shutter: a box above the window and slats outside the glass. */
.headrail.roller{height:9px;border-radius:5px 5px 2px 2px;background:linear-gradient(to bottom,color-mix(in srgb,var(--rail) 70%,#fff) 0,var(--rail) 60%)}
.headrail.shutter{height:12px;border-radius:2px;background:var(--frame);box-shadow:0 0 0 1px color-mix(in srgb,var(--frame) 75%,#000),inset 0 -2px 0 color-mix(in srgb,var(--frame) 80%,#000)}
.fabric.roller{box-shadow:inset 0 1px 0 color-mix(in srgb,#fff 25%,transparent)}
.fabric.shutter{background-image:repeating-linear-gradient(to bottom,color-mix(in srgb,#fff 18%,transparent) 0 1px,transparent 1px 5px,color-mix(in srgb,#000 22%,transparent) 5px 6px)}
.pane.outside .sash,.pane.outside .mullion{z-index:1}
/* Frosted glass at the bottom of the window: foil on the glass, with only a faint edge where it stops. */
.frost{position:absolute;left:0;right:0;bottom:0;pointer-events:none;background:linear-gradient(180deg,var(--frost,rgba(255,255,255,.7)),var(--frost,rgba(236,239,242,.78)));box-shadow:0 -1px 0 rgba(0,0,0,.07)}

/* A blind in front of the frame: as wide as the headrail, its cords along the outer edges. */
.blind-layer{position:absolute;top:0;bottom:0;pointer-events:none}
.inside-blind{left:-4px;right:-4px}.frame.simple .inside-blind{left:-2px;right:-2px}
.front-blind{left:-10px;right:-10px}.frame.simple .front-blind{left:-12px;right:-12px}
.front-part{position:absolute;top:0;bottom:0}
.front-blind .front-part .fabric{box-shadow:0 1px 2px rgba(0,0,0,.18)}
/* In front of the frame the cords hang a little inwards: you hardly see them. */
.front-blind .cord{opacity:.35}
.front-blind .cord.left,.front-blind .weight.left{left:4px}.front-blind .cord.right,.front-blind .weight.right{right:4px}
/* The rails are exactly as wide as the fabric. */
.frame.mount-inside .grip{left:-4px;right:-4px}.frame.simple.mount-inside .grip{left:-2px;right:-2px}
.frame.mount-front .grip{left:-10px;right:-10px}.frame.simple.mount-front .grip{left:-12px;right:-12px}
/* A piece of wall around the window: plaster lit by the window, fading into the card at its edges,
   with the reveals (the sides of the opening) beside the frame: one in the light, one in the shade. */
.wall{position:relative;display:flex;flex-direction:column;align-items:center;--wt:16px;--wb:16px;--wf:7px;--wft:var(--wf);--wfb:var(--wf);padding:var(--wt) 22px var(--wb);max-width:100%;box-sizing:border-box;
  background:linear-gradient(100deg,color-mix(in srgb,var(--wall) 94%,#000),transparent 35%,transparent 65%,color-mix(in srgb,var(--wall) 95%,#000)),
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='90' height='90'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .07 0'/%3E%3C/filter%3E%3Crect width='90' height='90' filter='url(%23n)'/%3E%3C/svg%3E"),var(--wall);
  -webkit-mask-image:linear-gradient(90deg,transparent,#000 var(--wf),#000 calc(100% - var(--wf)),transparent),linear-gradient(transparent,#000 var(--wft),#000 calc(100% - var(--wfb)),transparent);
  -webkit-mask-composite:source-in;mask-image:linear-gradient(90deg,transparent,#000 var(--wf),#000 calc(100% - var(--wf)),transparent),linear-gradient(transparent,#000 var(--wft),#000 calc(100% - var(--wfb)),transparent);mask-composite:intersect}
.wall .reveal{position:absolute;top:var(--wt);bottom:var(--wb);pointer-events:none;
  background:linear-gradient(90deg,color-mix(in srgb,var(--wall) 72%,#000),color-mix(in srgb,var(--wall) 84%,#000) 49.9%,color-mix(in srgb,var(--wall) 94%,#fff) 50%,color-mix(in srgb,var(--wall) 97%,#000));
  box-shadow:-1px 0 0 color-mix(in srgb,var(--wall) 70%,#fff),1px 0 0 color-mix(in srgb,var(--wall) 70%,#fff)}
.wall.inside .reveal{box-shadow:-1px 0 0 color-mix(in srgb,var(--wall) 70%,#fff),1px 0 0 color-mix(in srgb,var(--wall) 70%,#fff),inset 0 5px 4px -3px rgba(0,0,0,.28),0 -1px 0 color-mix(in srgb,var(--wall) 70%,#fff)}
.wall:has(.sill) .reveal{bottom:calc(var(--wb) + 6px)}
.wall .sill{position:relative;box-shadow:0 2px 0 color-mix(in srgb,var(--frame) 72%,#000),0 4px 5px rgba(0,0,0,.22)}
.wall.front .reveal{top:calc(var(--wt) + 6px)}
@container (max-width:200px){.wall{--wt:9px;--wb:9px;--wf:2px;padding:var(--wt) 8px var(--wb);border-radius:3px}}
/* The wall up to a ceiling (with a shadow in the corner) and down to a floor with a skirting board. */
.wall.to-ceiling{--wt:15px;--wft:0px}
.wall.to-floor{--wb:10px;--wfb:0px}
.wall-ceiling{position:absolute;left:0;right:0;top:0;height:8px;pointer-events:none;
  background:linear-gradient(color-mix(in srgb,var(--wall) 22%,#fff),color-mix(in srgb,var(--wall) 32%,#fff));
  box-shadow:0 1px 0 color-mix(in srgb,var(--wall) 80%,#000),0 3px 4px -1px rgba(0,0,0,.12)}
.wall-floor{position:absolute;left:0;right:0;bottom:0;height:10px;pointer-events:none;
  background:repeating-linear-gradient(90deg,transparent 0 13px,rgba(0,0,0,.08) 13px 14px),linear-gradient(#c7a37a,#b48d62)}
.wall-floor::before{content:"";position:absolute;left:0;right:0;bottom:100%;height:6px;
  background:linear-gradient(#f5f4f1,#e9e7e2);box-shadow:inset 0 1px 0 #fff,0 -1px 0 color-mix(in srgb,var(--wall) 78%,#000)}
.wall.front .headrail{box-shadow:0 0 0 1px var(--edge),0 3px 4px rgba(0,0,0,.25)}
.wall .front-blind .front-part .fabric{box-shadow:0 2px 5px rgba(0,0,0,.28)}
/* A ventilation grille in the frame above a pane: the glass starts below it. */
.vent{position:absolute;top:3px;height:max(8px,10%);pointer-events:none;background:var(--frame);
  box-shadow:inset 0 -1px 0 color-mix(in srgb,var(--frame) 72%,#000)}
.vent::before{content:"";position:absolute;left:1px;right:1px;top:1px;bottom:38%;border-radius:1px;
  background:repeating-linear-gradient(to bottom,#6f7378 0 1px,#b9bcc0 1px 2.2px);box-shadow:0 0 0 .5px color-mix(in srgb,var(--frame) 55%,#000)}
.vent.simple{top:0}
.pane.outside .vent{z-index:1}
.window.wrap{flex-wrap:wrap} /* a window_ratio with two blinds: the Left/Right windows go below */
.mini-row{display:flex;gap:12px;justify-content:center;flex-basis:100%}
/* Between two panes of glass: a mullion in the frame colour. */
.mullion{position:absolute;top:0;bottom:0;background:var(--frame);pointer-events:none;box-shadow:0 0 0 1px color-mix(in srgb,var(--frame) 78%,#000)}
.mullion.simple{box-shadow:none}
/* Skylight: a roof window seen at an angle. */
.frame.skylight{transform:perspective(320px) rotateX(16deg);transform-origin:50% 100%;border-radius:3px;
  box-shadow:0 0 0 1px color-mix(in srgb,var(--frame) 78%,#000),0 0 0 4px color-mix(in srgb,var(--frame) 55%,#555)}
.sill.skylight{display:none} /* a roof window has flashing around it, no sill */
.fabric.skylight{box-shadow:inset 0 1px 0 color-mix(in srgb,#fff 25%,transparent)}
/* Awning: striped fabric outside, from a cassette, with a scalloped edge. */
.headrail.awning{height:10px;border-radius:2px 2px 4px 4px;background:var(--frame);box-shadow:0 0 0 1px color-mix(in srgb,var(--frame) 75%,#000),inset 0 -2px 0 color-mix(in srgb,var(--frame) 80%,#000)}
.fabric.awning{background:repeating-linear-gradient(to right,var(--fabric) 0 7px,color-mix(in srgb,#fff 55%,var(--fabric)) 7px 14px);box-shadow:0 3px 4px -2px rgba(0,0,0,.35)}
.fabric.awning::after{content:"";position:absolute;left:0;right:0;bottom:-4px;height:4px;
  background:radial-gradient(circle at 50% 0,var(--fabric) 3.2px,transparent 3.6px) 0 0/7px 4px}
/* Sun on the window: a warm glow on the glass, under the blind. */
.pane::before{content:"";position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .8s;
  background:linear-gradient(160deg,rgba(255,206,92,.8),rgba(255,190,80,.45) 60%,rgba(255,190,80,.25))}
.room.sunny .pane::before{opacity:1}
.pill.sun{color:#e69500;background:color-mix(in srgb,#ffb300 18%,transparent)}
.pill.battery{color:var(--error-color,#db4437);background:color-mix(in srgb,var(--error-color,#db4437) 14%,transparent)}
.pill[hidden]{display:none}
/* Rails and handles glide with the fabric. */
.grip{transition:top .45s,left .45s}.rail{transition:top .45s}
.dragging .grip,.dragging .rail{transition:none}
/* Venetian blind: slats that open with the tilt (--open 0 = closed, 1 = fully open). */
.fabric.venetian{--slat:calc(6px * (1 - var(--open,0) * .75));background:repeating-linear-gradient(to bottom,var(--fabric) 0 var(--slat),color-mix(in srgb,#000 18%,var(--fabric)) var(--slat) calc(var(--slat) + .7px),transparent calc(var(--slat) + .7px) 6px)}
/* Curtains: a rod with finials, gathered folds, a round handle on the inner edge. */
.headrail.curtain{height:3px;border-radius:2px;margin-bottom:2px;position:relative}
.headrail.curtain::before,.headrail.curtain::after{content:"";position:absolute;top:-2px;width:7px;height:7px;border-radius:50%;background:var(--rail)}
.headrail.curtain::before{left:-3px}.headrail.curtain::after{right:-3px}
.curtain-box{position:absolute;top:calc(-1 * var(--frame-top,4px));bottom:-3px;pointer-events:none}
.curtain-panel{position:absolute;top:0;bottom:0;background:var(--fabric);opacity:var(--fabric-opacity,1);transition:width .45s;
  background-image:repeating-linear-gradient(to right,color-mix(in srgb,#fff 14%,transparent) 0 2px,transparent 2px 5px,color-mix(in srgb,#000 12%,transparent) 5px 7px)}
.curtain-panel.side-l{left:0;border-radius:0 0 3px 0}.curtain-panel.side-r{right:0;border-radius:0 0 0 3px}
.dragging .curtain-panel{transition:none}
/* Vertical blind: standing slats that turn with the tilt (--open 0 = closed, 1 = open). */
.curtain-panel.vertical{--slat-width:calc(8px * (1 - var(--open,0) * .75));background:repeating-linear-gradient(to right,var(--fabric) 0 var(--slat-width),color-mix(in srgb,#000 18%,var(--fabric)) var(--slat-width) calc(var(--slat-width) + .7px),transparent calc(var(--slat-width) + .7px) 8px);bottom:0;border-radius:0}
.grip.grip-x{top:50%;width:14px;height:30px;margin:0;left:50%;right:auto;transform:translate(-50%,-50%);display:flex;align-items:center;justify-content:center;cursor:ew-resize}
.grip.grip-x b{position:static;width:10px;height:26px;border-radius:6px;transform:none}
.tilt{display:flex;align-items:center;gap:8px;margin-top:10px;color:var(--secondary-text-color);font-size:12px}
.tilt[hidden]{display:none}
.grip[hidden]{display:none}
.tilt ha-icon{--mdc-icon-size:18px}
.tilt input{flex:1;min-width:0;accent-color:var(--primary-color,#03a9f4)}
.tilt span{min-width:34px;text-align:right}
/* The cords are fixed: they hang from the headrail to halfway the window, with a weight at the end. */
.cords{position:absolute;top:calc(-1 * var(--frame-top,4px));height:calc(50% + var(--frame-top,4px));pointer-events:none}
.cord{position:absolute;top:0;bottom:4px;width:1px;background:color-mix(in srgb,var(--fabric) 55%,#fff);opacity:.8;box-shadow:0 0 0 .5px color-mix(in srgb,var(--rail) 18%,transparent)}
.cord.left{left:1px}.cord.right{right:1px}
.weight{position:absolute;bottom:-4px;width:3px;height:6px;margin-left:-1px;border-radius:1px;background:var(--rail)}
.weight.left{left:1px}.weight.right{right:1px;margin-right:-1px}
.dragging .fabric{transition:none}
.fabric-top{top:calc(-1 * var(--frame-top,4px));height:var(--frame-top,4px);transition:none}
.fabric-top[hidden]{display:none}
.frame.simple{--frame-top:2px}
.rail{position:absolute;left:0;right:0;height:3px;background:var(--rail);pointer-events:none}
.grip{position:absolute;left:-7px;right:-7px;height:22px;margin-top:-10px;cursor:ns-resize;touch-action:none;display:flex;align-items:center;justify-content:center;outline:none}
.grip span{display:block;width:100%;height:4px;border-radius:2px;background:var(--rail);box-shadow:0 0 0 1px var(--edge)}
.grip b{position:absolute;width:24px;height:11px;border-radius:6px;background:var(--card-background-color,#fff);border:1.5px solid var(--rail)}
.grip:focus-visible b{border-color:var(--primary-color);box-shadow:0 0 0 2px color-mix(in srgb,var(--primary-color) 35%,transparent)}
.grip.dim{opacity:.45}
.label{font-size:11px;color:var(--secondary-text-color);margin-top:5px;min-height:14px}
.buttons{display:flex;border:1px solid var(--divider-color,rgba(0,0,0,.12));border-radius:10px;overflow:hidden;margin-top:14px}
.house-buttons{margin-top:0}
.btn{flex:1;min-width:0;display:flex;align-items:center;justify-content:center;gap:4px;min-height:36px;padding:0 4px;border:none;background:none;color:var(--primary-text-color);font:inherit;font-size:12.5px;cursor:pointer;--mdc-icon-size:17px;white-space:nowrap}
.btn+.btn{border-left:1px solid var(--divider-color,rgba(0,0,0,.12))}
.btn:hover{background:var(--soft)}
.btn.sent{background:color-mix(in srgb,var(--primary-color) 16%,transparent)}
.btn.lock{color:var(--secondary-text-color)}
.btn span{overflow:hidden;text-overflow:ellipsis}
.narrow .btn:not(.lock) ha-icon{display:none}
.house-buttons .btn{flex:none;padding:0 12px}
.msg{font-size:12px;color:var(--warn);min-height:16px;margin-top:6px}
.msg:empty{display:none} /* only takes room while it says something */
.house-msg{margin:4px 4px 0}
.menu-wrap{position:relative}
.dots{border:none;background:none;color:var(--secondary-text-color);cursor:pointer;padding:6px;border-radius:50%;--mdc-icon-size:20px}
.dots:hover{background:var(--soft)}
.menu{position:absolute;right:0;top:38px;z-index:5;min-width:220px;background:var(--card-background-color,#fff);border:1px solid var(--divider-color,rgba(0,0,0,.12));border-radius:10px;padding:4px;box-shadow:0 4px 14px rgba(0,0,0,.18)}
.menu-item{display:flex;align-items:center;gap:8px;width:100%;border:none;background:none;color:var(--primary-text-color);font:inherit;font-size:13px;padding:8px 10px;border-radius:8px;cursor:pointer;--mdc-icon-size:18px;text-align:left}
.menu-item:hover{background:var(--soft)}
`;

/* ======================================================================================
 * Visual editor
 * ====================================================================================== */

const EDITOR_STRINGS = {
  en: {
    mount: "Blind hangs", mount_inside: "Inside the window opening", mount_front: "In front of the frame",
    vent: "Ventilation grille (panes)", vent_help: "Panes with a grille at the top, counted from the left, such as 2 or 1,2. Empty = none",
    sill: "Window sill", wall: "Wall around the window", wall_help: "A piece of wall with the sides of the window opening. With In front of the frame, the blind is wider than the window", to_ceiling_help: "With the wall: up to the ceiling", to_floor_help: "With the wall: down to the floor, with a skirting board", to_ceiling: "Up to the ceiling", to_floor: "Down to the floor", frosted_glass: "Frosted glass at the bottom (%)", frosted_glass_help: "Height of frosted glass from the bottom, with a bar above it. 0 = none",
    bt_skylight: "Skylight / roof window", bt_awning: "Awning", battery: "Battery sensor (optional)", battery_help: "Shows a warning when the battery is low. A sensor in % or a low-battery binary sensor", facing: "Window faces (°, optional)", facing_help: "0 = north, 90 = east, 180 = south, 270 = west. Shows when the sun shines on the window", tap_to_move: "Tap the window to move", tap_to_move_help: "Tap anywhere in the window and the nearest rail moves there", travel_time: "Travel time (seconds)", travel_time_help: "How long a full move takes; the fabric slides along at that speed. 0 = straight away", battery_low: "Battery warning below (%)", battery_low_help: "For battery sensors in %",
    window_ratio: "Window shape", wr_tall: "Tall (standard)", wr_square: "Square", wr_landscape: "Landscape (4:3)", wr_wide: "Wide (2:1)", wr_custom: "Own ratio", window_ratio_text: "Own ratio (width:height)", window_ratio_text_help: "For example 3:4 or 16:9", window_panes: "Panes of glass", window_panes_help: "2 or 3 for equal panes, or widths such as 1:2:1. Empty = one pane. Not used with two blinds in one window",
    bt_card: "Same as the card",
    bt_vertical: "Vertical blind",
    bt_curtain: "Curtain", curtain_open: "Curtain opens to", co_center: "Middle (two halves)", co_left: "Left", co_right: "Right",
    bt_venetian: "Venetian blind", tilt: "Tilt entity (optional)", tilt_help: "Leave empty to tilt the bottom covers",
    blind_type: "Type of blind", bt_pleated: "Pleated / honeycomb", bt_roller: "Roller blind", bt_shutter: "Roller shutter", blind_type_help: "Sets the look: pleats and cords for pleated blinds, plain fabric for a roller blind, slats outside the window for a roller shutter",
    frame_style: "Window frame", fs_realistic: "Realistic", fs_simple: "Simple", frame_style_help: "Realistic: frame, sash and a deep sill. Simple: a thin frame",
    look: "Look", cords: "Cords", headrail: "Headrail", pleats: "Pleats", cords_help: "Cords with small weights next to the fabric", headrail_help: "A bar above the window that the blind hangs from", pleats_help: "Fine horizontal lines in the fabric, like a pleated or honeycomb blind",
    bottom_help: "Leave empty for a top-down blind that only has a top rail",
    sky: "Sky and weather",
    rain_drops: "Drops on the glass", rain_drops_help: "Raindrops when it rains, snowflakes when it snows, hailstones with hail",
    sun_glass: "Glass follows the sun", sun_glass_help: "The window shows the sky: light blue by day, orange at sunrise and sunset, dark blue at night. Off = the glass colour below", weather: "Weather (optional)", weather_help: "Clouds, rain and fog make the glass greyer, and rain, snow and hail show on the glass", glass_color: "Glass", wall_color: "Wall",
    fabric_opacity: "Fabric opacity", fabric_opacity_help: "100% = blackout. Lower lets the window show through, like a light-filtering fabric",
    colors: "Colours", room_colors: "Own colours for this room", custom_colors: "Use own colours", custom_colors_help: "Pick colours that look like your own blinds. Off = the theme colours",
    fabric_color: "Fabric", rail_color: "Rails", frame_color: "Frame",
    general: "General", title: "Header title", show_header: "Show whole-house header", all_up: "All up (script or scene)",
    all_down: "All down (script or scene)", rooms: "Rooms", addRoom: "Add room", room: "Room", name: "Name", icon: "Icon",
    floor: "Floor", bottom: "Bottom rail – cover or cover group (both blinds)",
    top: "Top rail – cover or cover group (both blinds)", individual: "Two blinds in the window (optional)",
    left_bottom: "Left blind – bottom", left_top: "Left blind – top", right_bottom: "Right blind – bottom",
    right_top: "Right blind – top", invert_top: "Top rail reports 100 at the top of the window",
    invert_top_help: "On by default, for MotionBlinds. Turn it off for blinds such as Hunter Douglas PowerView, where the top rail reports 0 at the top",
    invert_top_all: "Top rails report 100 at the top of the window",
    invert_top_all_help: "On by default, for MotionBlinds. Turn it off for Hunter Douglas PowerView. Applies to every room, and each room can change it",
    door: "Door / window sensor", door_side: "Door is behind",
    side_both: "Both blinds", side_left: "Left blind", side_right: "Right blind", buttons: "Buttons",
    addButton: "Add button", defaults: "Use standard buttons (up · stop · down)", noButtons: "No buttons",
    btype: "Button does", t_script: "Run a script", t_scene: "Activate a scene", t_position: "Move to a position",
    t_stop: "Stop", t_entity: "Run an automation or button", script: "Script", scene: "Scene",
    entity: "Automation or button", pos_top: "Top rail", pos_top_help: "0 = rail at the top", pos_bottom: "Bottom rail",
    pos_bottom_help: "100 = blind fully up, 0 = fully down", door_side_help: "Only this side is stopped from going down",
    floor_help: "Rooms with the same floor are grouped under one heading", door_check: "Block when the door is open (moves the blind down)",
    up: "Move up", downMove: "Move down", remove: "Remove",
    standardButtons: "Standard buttons are used: up, stop and down.",
  },
  da: {
    mount: "Gardinet hænger", mount_inside: "Inde i vindueshullet", mount_front: "Foran karmen",
    vent: "Ventilationsrist (ruder)", vent_help: "Ruder med en rist foroven, talt fra venstre, fx 2 eller 1,2. Tom = ingen",
    sill: "Vindueskarm", wall: "Væg rundt om vinduet", wall_help: "Et stykke væg med siderne af vindueshullet. Foran karmen er gardinet bredere end vinduet", to_ceiling_help: "Med væggen: op til loftet", to_floor_help: "Med væggen: ned til gulvet, med en fodliste", to_ceiling: "Op til loftet", to_floor: "Ned til gulvet", frosted_glass: "Matteret glas forneden (%)", frosted_glass_help: "Højden af matteret glas målt fra bunden, med en tværpost ovenover. 0 = intet",
    bt_skylight: "Ovenlysvindue", bt_awning: "Markise", battery: "Batterisensor (valgfri)", battery_help: "Viser en advarsel, når batteriet er lavt. En sensor i % eller en binær sensor for lavt batteri", facing: "Vinduet vender mod (°, valgfri)", facing_help: "0 = nord, 90 = øst, 180 = syd, 270 = vest. Viser, når solen skinner på vinduet", tap_to_move: "Tryk på vinduet for at flytte", tap_to_move_help: "Tryk et vilkårligt sted i vinduet, og den nærmeste skinne flytter sig dertil", travel_time: "Køretid (sekunder)", travel_time_help: "Hvor lang tid en hel bevægelse tager; stoffet glider med i det tempo. 0 = med det samme", battery_low: "Batteriadvarsel under (%)", battery_low_help: "For batterisensorer i %",
    window_ratio: "Vinduets form", wr_tall: "Højt (standard)", wr_square: "Kvadratisk", wr_landscape: "Bredformat (4:3)", wr_wide: "Bredt (2:1)", wr_custom: "Eget forhold", window_ratio_text: "Eget forhold (bredde:højde)", window_ratio_text_help: "For eksempel 3:4 eller 16:9", window_panes: "Ruder", window_panes_help: "2 eller 3 for lige brede ruder, eller bredder som 1:2:1. Tom = én rude. Bruges ikke med to gardiner i ét vindue",
    bt_card: "Samme som kortet",
    bt_vertical: "Lodret lamelgardin",
    bt_curtain: "Gardin", curtain_open: "Gardinet åbner mod", co_center: "Midten (to halvdele)", co_left: "Venstre", co_right: "Højre",
    bt_venetian: "Persienne", tilt: "Vippe-entitet (valgfri)", tilt_help: "Lad den være tom for at vippe de nederste skinner",
    blind_type: "Gardintype", bt_pleated: "Plissé / honeycomb", bt_roller: "Rullegardin", bt_shutter: "Rulleskodde", blind_type_help: "Bestemmer udseendet: folder og snore for plissé, glat stof for rullegardin, lameller uden for vinduet for rulleskodde",
    frame_style: "Vinduesramme", fs_realistic: "Realistisk", fs_simple: "Enkel", frame_style_help: "Realistisk: karm, ramme og dyb vindueskarm. Enkel: en tynd ramme",
    look: "Udseende", cords: "Snore", headrail: "Topskinne", pleats: "Plisséfolder", cords_help: "Snore med små lodder ved siden af stoffet", headrail_help: "En skinne over vinduet, som gardinet hænger i", pleats_help: "Fine vandrette linjer i stoffet, som et plissé- eller honeycomb-gardin",
    bottom_help: "Lad den være tom for et gardin, der kun har en øvre skinne",
    sky: "Himmel og vejr",
    rain_drops: "Dråber på glasset", rain_drops_help: "Regndråber når det regner, snefnug når det sner, haglkorn ved hagl",
    sun_glass: "Glasset følger solen", sun_glass_help: "Vinduet viser himlen: lyseblå om dagen, orange ved solopgang og solnedgang, mørkeblå om natten. Fra = glasfarven nedenfor", weather: "Vejr (valgfrit)", weather_help: "Skyer, regn og tåge gør glasset grårere, og regn, sne og hagl ses på glasset", glass_color: "Glas", wall_color: "Væg",
    fabric_opacity: "Stoffets tæthed", fabric_opacity_help: "100 % = mørklægning. Lavere lader vinduet skinne igennem, som et lysgennemtrængeligt stof",
    colors: "Farver", room_colors: "Egne farver for dette rum", custom_colors: "Brug egne farver", custom_colors_help: "Vælg farver, der ligner dine egne gardiner. Fra = temaets farver",
    fabric_color: "Stof", rail_color: "Skinner", frame_color: "Ramme",
    general: "Generelt", title: "Overskrift", show_header: "Vis linjen for hele huset", all_up: "Alle op (script eller scene)",
    all_down: "Alle ned (script eller scene)", rooms: "Rum", addRoom: "Tilføj rum", room: "Rum", name: "Navn", icon: "Ikon",
    floor: "Etage", bottom: "Nederste skinne – gardin eller gardingruppe (begge gardiner)",
    top: "Øverste skinne – gardin eller gardingruppe (begge gardiner)", individual: "To gardiner i vinduet (valgfrit)",
    left_bottom: "Venstre gardin – nederst", left_top: "Venstre gardin – øverst", right_bottom: "Højre gardin – nederst",
    right_top: "Højre gardin – øverst", invert_top: "Øverste skinne melder 100, når den er helt oppe",
    invert_top_help: "Slået til som standard, til MotionBlinds. Slå det fra for gardiner som Hunter Douglas PowerView, hvor øverste skinne melder 0, når den er helt oppe",
    invert_top_all: "Øverste skinner melder 100, når de er helt oppe",
    invert_top_all_help: "Slået til som standard, til MotionBlinds. Slå det fra til Hunter Douglas PowerView. Gælder alle rum, og hvert rum kan ændre det",
    door: "Dør- eller vinduessensor", door_side: "Døren sidder bag",
    side_both: "Begge gardiner", side_left: "Venstre gardin", side_right: "Højre gardin", buttons: "Knapper",
    addButton: "Tilføj knap", defaults: "Brug standardknapper (op · stop · ned)", noButtons: "Ingen knapper",
    btype: "Knappen skal", t_script: "Køre et script", t_scene: "Aktivere en scene", t_position: "Køre til en position",
    t_stop: "Stoppe", t_entity: "Køre en automatisering eller knap", script: "Script", scene: "Scene",
    entity: "Automatisering eller knap", pos_top: "Øverste skinne", pos_top_help: "0 = skinnen helt oppe", pos_bottom: "Nederste skinne",
    pos_bottom_help: "100 = gardinet helt oppe, 0 = helt nede", door_side_help: "Kun den side stoppes i at køre ned",
    floor_help: "Rum med samme etage samles under én overskrift", door_check: "Spær når døren er åben (kører gardinet ned)",
    up: "Flyt op", downMove: "Flyt ned", remove: "Fjern",
    standardButtons: "Standardknapperne bruges: op, stop og ned.",
  },
  nl: {
    mount: "Raambekleding hangt", mount_inside: "In de dag (in het kozijn)", mount_front: "Op de dag (vóór het kozijn)",
    vent: "Ventilatierooster (ruiten)", vent_help: "Ruiten met een rooster bovenin, geteld vanaf links, bijvoorbeeld 2 of 1,2. Leeg = geen",
    sill: "Vensterbank", wall: "Muur rond het raam", wall_help: "Een stuk muur met de zijkanten van de raamopening. Op de dag is de raambekleding breder dan het raam", to_ceiling_help: "Met de muur: tot aan het plafond", to_floor_help: "Met de muur: tot op de vloer, met een plint", to_ceiling: "Tot aan het plafond", to_floor: "Tot op de vloer", frosted_glass: "Melkglas onderin (%)", frosted_glass_help: "Hoogte van het melkglas vanaf de onderkant, met een tussenregel erboven. 0 = geen",
    bt_skylight: "Dakraam", bt_awning: "Zonnescherm", battery: "Batterijsensor (optioneel)", battery_help: "Toont een waarschuwing als de batterij bijna leeg is. Een sensor in % of een binaire sensor voor een lege batterij", facing: "Raam ligt op (°, optioneel)", facing_help: "0 = noord, 90 = oost, 180 = zuid, 270 = west. Laat zien wanneer de zon op het raam staat", tap_to_move: "Tik op het raam om te verplaatsen", tap_to_move_help: "Tik ergens in het raam en de dichtstbijzijnde rail gaat daarheen", travel_time: "Looptijd (seconden)", travel_time_help: "Hoe lang een volledige beweging duurt; de stof schuift met die snelheid mee. 0 = meteen", battery_low: "Batterijwaarschuwing onder (%)", battery_low_help: "Voor batterijsensoren in %",
    window_ratio: "Vorm van het raam", wr_tall: "Staand (standaard)", wr_square: "Vierkant", wr_landscape: "Liggend (4:3)", wr_wide: "Breed (2:1)", wr_custom: "Eigen verhouding", window_ratio_text: "Eigen verhouding (breedte:hoogte)", window_ratio_text_help: "Bijvoorbeeld 3:4 of 16:9", window_panes: "Ruiten", window_panes_help: "2 of 3 voor even brede ruiten, of breedtes zoals 1:2:1. Leeg = één ruit. Niet bij twee jaloezieën in één raam",
    bt_card: "Zoals de kaart",
    bt_vertical: "Verticale lamellen",
    bt_curtain: "Gordijn", curtain_open: "Gordijn gaat open naar", co_center: "Midden (twee delen)", co_left: "Links", co_right: "Rechts",
    bt_venetian: "Jaloezie", tilt: "Kantel-entiteit (optioneel)", tilt_help: "Laat leeg om de onderlatten te kantelen",
    blind_type: "Soort raambekleding", bt_pleated: "Plissé / duette", bt_roller: "Rolgordijn", bt_shutter: "Rolluik", blind_type_help: "Bepaalt het uiterlijk: plissé met koordjes, effen doek voor een rolgordijn, lamellen buiten het raam voor een rolluik",
    frame_style: "Kozijn", fs_realistic: "Realistisch", fs_simple: "Eenvoudig", frame_style_help: "Realistisch: kozijn, raamvleugel en een diepe vensterbank. Eenvoudig: een dunne rand",
    look: "Uiterlijk", cords: "Koordjes", headrail: "Bovenbalk", pleats: "Plissé", cords_help: "Koordjes met kleine gewichtjes naast de stof", headrail_help: "Een balk boven het raam waar de raambekleding aan hangt", pleats_help: "Fijne horizontale lijntjes in de stof, zoals bij plissé of duette",
    bottom_help: "Laat leeg voor raambekleding met alleen een bovenlat (top-down)",
    sky: "Lucht en weer",
    rain_drops: "Druppels op het glas", rain_drops_help: "Regendruppels bij regen, sneeuwvlokjes bij sneeuw, hagelkorrels bij hagel",
    sun_glass: "Glas volgt de zon", sun_glass_help: "Het raam toont de lucht: lichtblauw overdag, oranje bij zonsopkomst en zonsondergang, donkerblauw in de nacht. Uit = de glaskleur hieronder", weather: "Weer (optioneel)", weather_help: "Bewolking, regen en mist maken het glas grijzer, en regen, sneeuw en hagel zie je op het glas", glass_color: "Glas", wall_color: "Muur",
    fabric_opacity: "Dekking van de stof", fabric_opacity_help: "100% = verduisterend. Lager laat het raam doorschemeren, zoals een lichtdoorlatende stof",
    colors: "Kleuren", room_colors: "Eigen kleuren voor deze kamer", custom_colors: "Eigen kleuren gebruiken", custom_colors_help: "Kies kleuren die op je eigen gordijnen lijken. Uit = de kleuren van je thema",
    fabric_color: "Stof", rail_color: "Rails", frame_color: "Kozijn",
    general: "Algemeen", title: "Titel van de kop", show_header: "Kop voor het hele huis tonen", all_up: "Alles omhoog (script of scène)",
    all_down: "Alles omlaag (script of scène)", rooms: "Kamers", addRoom: "Kamer toevoegen", room: "Kamer", name: "Naam", icon: "Pictogram",
    floor: "Verdieping", bottom: "Onderrail – raambekleding of groep (beide gordijnen)",
    top: "Bovenrail – raambekleding of groep (beide gordijnen)", individual: "Twee gordijnen in het raam (optioneel)",
    left_bottom: "Linker gordijn – onder", left_top: "Linker gordijn – boven", right_bottom: "Rechter gordijn – onder",
    right_top: "Rechter gordijn – boven", invert_top: "Bovenrail meldt 100 als hij helemaal boven is",
    invert_top_help: "Staat standaard aan, voor MotionBlinds. Zet het uit voor gordijnen zoals Hunter Douglas PowerView, waar de bovenrail 0 meldt als hij helemaal boven is",
    invert_top_all: "Bovenrails melden 100 als ze helemaal boven zijn",
    invert_top_all_help: "Staat standaard aan, voor MotionBlinds. Zet het uit voor Hunter Douglas PowerView. Geldt voor elke kamer, en elke kamer kan het aanpassen",
    door: "Deur- of raamsensor", door_side: "Deur zit achter",
    side_both: "Beide gordijnen", side_left: "Linker gordijn", side_right: "Rechter gordijn", buttons: "Knoppen",
    addButton: "Knop toevoegen", defaults: "Standaardknoppen gebruiken (omhoog · stop · omlaag)", noButtons: "Geen knoppen",
    btype: "Knop doet", t_script: "Een script uitvoeren", t_scene: "Een scène activeren", t_position: "Naar een positie gaan",
    t_stop: "Stoppen", t_entity: "Een automatisering of knop uitvoeren", script: "Script", scene: "Scène",
    entity: "Automatisering of knop", pos_top: "Bovenrail", pos_top_help: "0 = rail helemaal boven", pos_bottom: "Onderrail",
    pos_bottom_help: "100 = gordijn helemaal omhoog, 0 = helemaal omlaag", door_side_help: "Alleen deze kant gaat dan niet omlaag",
    floor_help: "Kamers met dezelfde verdieping komen onder één kop", door_check: "Blokkeren als de deur openstaat (gordijn gaat omlaag)",
    up: "Omhoog verplaatsen", downMove: "Omlaag verplaatsen", remove: "Verwijderen",
    standardButtons: "De standaardknoppen worden gebruikt: omhoog, stop en omlaag.",
  },
  de: {
    mount: "Montage", mount_inside: "In der Fensterlaibung", mount_front: "Vor dem Rahmen",
    vent: "Lüftungsgitter (Scheiben)", vent_help: "Scheiben mit einem Gitter oben, von links gezählt, z. B. 2 oder 1,2. Leer = keins",
    sill: "Fensterbank", wall: "Wand um das Fenster", wall_help: "Ein Stück Wand mit den Seiten der Fensterlaibung. Vor dem Rahmen ist das Plissee breiter als das Fenster", to_ceiling_help: "Mit der Wand: bis zur Decke", to_floor_help: "Mit der Wand: bis zum Boden, mit Sockelleiste", to_ceiling: "Bis zur Decke", to_floor: "Bis zum Boden", frosted_glass: "Milchglas unten (%)", frosted_glass_help: "Höhe des Milchglases von unten, mit einem Kämpfer darüber. 0 = keins",
    bt_skylight: "Dachfenster", bt_awning: "Markise", battery: "Batteriesensor (optional)", battery_help: "Zeigt eine Warnung bei schwacher Batterie. Ein Sensor in % oder ein binärer Sensor für schwache Batterie", facing: "Fenster zeigt nach (°, optional)", facing_help: "0 = Norden, 90 = Osten, 180 = Süden, 270 = Westen. Zeigt, wann die Sonne auf das Fenster scheint", tap_to_move: "Tippen zum Bewegen", tap_to_move_help: "Irgendwo ins Fenster tippen, und die nächste Schiene fährt dorthin", travel_time: "Fahrzeit (Sekunden)", travel_time_help: "Wie lange eine volle Fahrt dauert; der Stoff gleitet in diesem Tempo mit. 0 = sofort", battery_low: "Batteriewarnung unter (%)", battery_low_help: "Für Batteriesensoren in %",
    window_ratio: "Fensterform", wr_tall: "Hoch (Standard)", wr_square: "Quadratisch", wr_landscape: "Quer (4:3)", wr_wide: "Breit (2:1)", wr_custom: "Eigenes Verhältnis", window_ratio_text: "Eigenes Verhältnis (Breite:Höhe)", window_ratio_text_help: "Zum Beispiel 3:4 oder 16:9", window_panes: "Scheiben", window_panes_help: "2 oder 3 für gleich breite Scheiben, oder Breiten wie 1:2:1. Leer = eine Scheibe. Nicht bei zwei Rollos in einem Fenster",
    bt_card: "Wie die Karte",
    bt_vertical: "Lamellenvorhang",
    bt_curtain: "Vorhang", curtain_open: "Vorhang öffnet nach", co_center: "Mitte (zwei Hälften)", co_left: "Links", co_right: "Rechts",
    bt_venetian: "Jalousie", tilt: "Neigungs-Entität (optional)", tilt_help: "Leer lassen, um die unteren Schienen zu neigen",
    blind_type: "Art des Behangs", bt_pleated: "Plissee / Wabenplissee", bt_roller: "Rollo", bt_shutter: "Rollladen", blind_type_help: "Bestimmt das Aussehen: Falten und Schnüre für Plissees, glatter Stoff für ein Rollo, Lamellen außen am Fenster für einen Rollladen",
    frame_style: "Fensterrahmen", fs_realistic: "Realistisch", fs_simple: "Einfach", frame_style_help: "Realistisch: Rahmen, Flügel und tiefe Fensterbank. Einfach: ein schmaler Rahmen",
    look: "Aussehen", cords: "Schnüre", headrail: "Kopfschiene", pleats: "Falten", cords_help: "Schnüre mit kleinen Gewichten neben dem Stoff", headrail_help: "Eine Schiene über dem Fenster, an der das Plissee hängt", pleats_help: "Feine waagerechte Linien im Stoff, wie bei einem Plissee oder Wabenplissee",
    bottom_help: "Leer lassen für ein Plissee, das nur eine obere Schiene hat",
    sky: "Himmel und Wetter",
    rain_drops: "Tropfen auf dem Glas", rain_drops_help: "Regentropfen bei Regen, Schneeflocken bei Schnee, Hagelkörner bei Hagel",
    sun_glass: "Glas folgt der Sonne", sun_glass_help: "Das Fenster zeigt den Himmel: hellblau am Tag, orange bei Sonnenauf- und -untergang, dunkelblau in der Nacht. Aus = die Glasfarbe unten", weather: "Wetter (optional)", weather_help: "Wolken, Regen und Nebel machen das Glas grauer, und Regen, Schnee und Hagel sieht man auf dem Glas", glass_color: "Glas", wall_color: "Wand",
    fabric_opacity: "Deckkraft des Stoffs", fabric_opacity_help: "100 % = verdunkelnd. Weniger lässt das Fenster durchscheinen, wie ein lichtdurchlässiger Stoff",
    colors: "Farben", room_colors: "Eigene Farben für diesen Raum", custom_colors: "Eigene Farben verwenden", custom_colors_help: "Wähle Farben, die deinen Plissees ähneln. Aus = die Farben des Themes",
    fabric_color: "Stoff", rail_color: "Schienen", frame_color: "Rahmen",
    general: "Allgemein", title: "Titel der Kopfzeile", show_header: "Kopfzeile für das ganze Haus anzeigen", all_up: "Alle hoch (Skript oder Szene)",
    all_down: "Alle runter (Skript oder Szene)", rooms: "Räume", addRoom: "Raum hinzufügen", room: "Raum", name: "Name", icon: "Symbol",
    floor: "Etage", bottom: "Untere Schiene – Abdeckung oder Gruppe (beide Plissees)",
    top: "Obere Schiene – Abdeckung oder Gruppe (beide Plissees)", individual: "Zwei Plissees im Fenster (optional)",
    left_bottom: "Linkes Plissee – unten", left_top: "Linkes Plissee – oben", right_bottom: "Rechtes Plissee – unten",
    right_top: "Rechtes Plissee – oben", invert_top: "Obere Schiene meldet 100, wenn sie ganz oben ist",
    invert_top_help: "Standardmäßig an, für MotionBlinds. Schalte es aus für Plissees wie Hunter Douglas PowerView, bei denen die obere Schiene ganz oben 0 meldet",
    invert_top_all: "Obere Schienen melden 100, wenn sie ganz oben sind",
    invert_top_all_help: "Standardmäßig an, für MotionBlinds. Schalte es aus für Hunter Douglas PowerView. Gilt für jeden Raum, und jeder Raum kann es ändern",
    door: "Tür- oder Fenstersensor", door_side: "Die Tür liegt hinter",
    side_both: "Beiden Plissees", side_left: "Linkem Plissee", side_right: "Rechtem Plissee", buttons: "Tasten",
    addButton: "Taste hinzufügen", defaults: "Standardtasten verwenden (hoch · stopp · runter)", noButtons: "Keine Tasten",
    btype: "Taste soll", t_script: "Ein Skript ausführen", t_scene: "Eine Szene aktivieren", t_position: "Eine Position anfahren",
    t_stop: "Stoppen", t_entity: "Eine Automatisierung oder Taste auslösen", script: "Skript", scene: "Szene",
    entity: "Automatisierung oder Taste", pos_top: "Obere Schiene", pos_top_help: "0 = Schiene ganz oben", pos_bottom: "Untere Schiene",
    pos_bottom_help: "100 = Plissee ganz oben, 0 = ganz unten", door_side_help: "Nur diese Seite fährt dann nicht runter",
    floor_help: "Räume mit derselben Etage stehen unter einer Überschrift", door_check: "Sperren, wenn die Tür offen ist (fährt das Plissee runter)",
    up: "Nach oben", downMove: "Nach unten", remove: "Entfernen",
    standardButtons: "Es werden die Standardtasten verwendet: hoch, stopp und runter.",
  },
  fr: {
    mount: "Pose du store", mount_inside: "Dans l'embrasure", mount_front: "Devant le cadre",
    vent: "Grille d'aération (vitres)", vent_help: "Vitres avec une grille en haut, comptées depuis la gauche, par exemple 2 ou 1,2. Vide = aucune",
    sill: "Appui de fenêtre", wall: "Mur autour de la fenêtre", wall_help: "Un morceau de mur avec les côtés de l’embrasure. Devant le cadre, le store est plus large que la fenêtre", to_ceiling_help: "Avec le mur : jusqu’au plafond", to_floor_help: "Avec le mur : jusqu’au sol, avec une plinthe", to_ceiling: "Jusqu’au plafond", to_floor: "Jusqu’au sol", frosted_glass: "Verre dépoli en bas (%)", frosted_glass_help: "Hauteur du verre dépoli depuis le bas, avec une traverse au-dessus. 0 = aucun",
    bt_skylight: "Fenêtre de toit", bt_awning: "Store banne", battery: "Capteur de batterie (facultatif)", battery_help: "Affiche un avertissement quand la batterie est faible. Un capteur en % ou un capteur binaire de batterie faible", facing: "Orientation de la fenêtre (°, facultatif)", facing_help: "0 = nord, 90 = est, 180 = sud, 270 = ouest. Indique quand le soleil donne sur la fenêtre", tap_to_move: "Toucher la fenêtre pour déplacer", tap_to_move_help: "Touchez n'importe où dans la fenêtre et le rail le plus proche s'y déplace", travel_time: "Durée de course (secondes)", travel_time_help: "Durée d'un mouvement complet ; le tissu glisse à cette vitesse. 0 = immédiatement", battery_low: "Alerte batterie sous (%)", battery_low_help: "Pour les capteurs de batterie en %",
    window_ratio: "Forme de la fenêtre", wr_tall: "Haute (standard)", wr_square: "Carrée", wr_landscape: "Paysage (4:3)", wr_wide: "Large (2:1)", wr_custom: "Proportion personnalisée", window_ratio_text: "Proportion personnalisée (largeur:hauteur)", window_ratio_text_help: "Par exemple 3:4 ou 16:9", window_panes: "Vitres", window_panes_help: "2 ou 3 pour des vitres de même largeur, ou des largeurs comme 1:2:1. Vide = une vitre. Pas utilisé avec deux stores dans une fenêtre",
    bt_card: "Comme la carte",
    bt_vertical: "Store à bandes verticales",
    bt_curtain: "Rideau", curtain_open: "Le rideau s’ouvre vers", co_center: "Milieu (deux pans)", co_left: "Gauche", co_right: "Droite",
    bt_venetian: "Store vénitien", tilt: "Entité d’inclinaison (facultatif)", tilt_help: "Laisser vide pour incliner les rails du bas",
    blind_type: "Type de store", bt_pleated: "Plissé / alvéolaire", bt_roller: "Store enrouleur", bt_shutter: "Volet roulant", blind_type_help: "Définit l’aspect : plis et cordons pour un store plissé, tissu uni pour un store enrouleur, lames à l’extérieur pour un volet roulant",
    frame_style: "Cadre de fenêtre", fs_realistic: "Réaliste", fs_simple: "Simple", frame_style_help: "Réaliste : dormant, ouvrant et appui profond. Simple : un cadre fin",
    look: "Apparence", cords: "Cordons", headrail: "Rail supérieur", pleats: "Plis", cords_help: "Cordons avec petits poids à côté du tissu", headrail_help: "Un rail au-dessus de la fenêtre auquel le store est suspendu", pleats_help: "Fines lignes horizontales dans le tissu, comme un store plissé ou alvéolaire",
    bottom_help: "Laisser vide pour un store qui n’a qu’un rail du haut",
    sky: "Ciel et météo",
    rain_drops: "Gouttes sur le verre", rain_drops_help: "Gouttes de pluie quand il pleut, flocons quand il neige, grêlons avec la grêle",
    sun_glass: "Le verre suit le soleil", sun_glass_help: "La fenêtre montre le ciel : bleu clair le jour, orange au lever et au coucher du soleil, bleu nuit la nuit. Désactivé = la couleur du verre ci-dessous", weather: "Météo (facultatif)", weather_help: "Nuages, pluie et brouillard grisent le verre, et la pluie, la neige et la grêle se voient sur le verre", glass_color: "Verre", wall_color: "Mur",
    fabric_opacity: "Opacité du tissu", fabric_opacity_help: "100 % = occultant. Moins laisse voir la fenêtre, comme un tissu tamisant",
    colors: "Couleurs", room_colors: "Couleurs propres à cette pièce", custom_colors: "Utiliser mes couleurs", custom_colors_help: "Choisissez des couleurs proches de vos stores. Désactivé = couleurs du thème",
    fabric_color: "Tissu", rail_color: "Rails", frame_color: "Cadre",
    general: "Général", title: "Titre de l'en-tête", show_header: "Afficher l'en-tête de toute la maison", all_up: "Tout monter (script ou scène)",
    all_down: "Tout descendre (script ou scène)", rooms: "Pièces", addRoom: "Ajouter une pièce", room: "Pièce", name: "Nom", icon: "Icône",
    floor: "Étage", bottom: "Rail du bas – volet ou groupe (les deux stores)",
    top: "Rail du haut – volet ou groupe (les deux stores)", individual: "Deux stores dans la fenêtre (facultatif)",
    left_bottom: "Store gauche – bas", left_top: "Store gauche – haut", right_bottom: "Store droit – bas",
    right_top: "Store droit – haut", invert_top: "Le rail du haut indique 100 quand il est tout en haut",
    invert_top_help: "Activé par défaut, pour MotionBlinds. Désactivez-le pour des stores comme Hunter Douglas PowerView, dont le rail du haut indique 0 tout en haut",
    invert_top_all: "Les rails du haut indiquent 100 quand ils sont tout en haut",
    invert_top_all_help: "Activé par défaut, pour MotionBlinds. Désactivez-le pour Hunter Douglas PowerView. S'applique à chaque pièce, et chaque pièce peut le modifier",
    door: "Capteur de porte ou fenêtre", door_side: "La porte est derrière",
    side_both: "Les deux stores", side_left: "Le store gauche", side_right: "Le store droit", buttons: "Boutons",
    addButton: "Ajouter un bouton", defaults: "Utiliser les boutons standard (monter · stop · descendre)", noButtons: "Aucun bouton",
    btype: "Le bouton doit", t_script: "Exécuter un script", t_scene: "Activer une scène", t_position: "Aller à une position",
    t_stop: "Arrêter", t_entity: "Lancer une automatisation ou un bouton", script: "Script", scene: "Scène",
    entity: "Automatisation ou bouton", pos_top: "Rail du haut", pos_top_help: "0 = rail tout en haut", pos_bottom: "Rail du bas",
    pos_bottom_help: "100 = store tout en haut, 0 = tout en bas", door_side_help: "Seul ce côté ne descendra pas",
    floor_help: "Les pièces du même étage sont regroupées sous un titre", door_check: "Bloquer si la porte est ouverte (descend le store)",
    up: "Monter", downMove: "Descendre", remove: "Supprimer",
    standardButtons: "Les boutons standard sont utilisés : monter, stop et descendre.",
  },
  es: {
    mount: "Montaje", mount_inside: "Dentro del hueco", mount_front: "Delante del marco",
    vent: "Rejilla de ventilación (cristales)", vent_help: "Cristales con una rejilla arriba, contados desde la izquierda, por ejemplo 2 o 1,2. Vacío = ninguna",
    sill: "Alféizar", wall: "Pared alrededor de la ventana", wall_help: "Un trozo de pared con los lados del hueco. Delante del marco, el estor es más ancho que la ventana", to_ceiling_help: "Con la pared: hasta el techo", to_floor_help: "Con la pared: hasta el suelo, con rodapié", to_ceiling: "Hasta el techo", to_floor: "Hasta el suelo", frosted_glass: "Vidrio esmerilado abajo (%)", frosted_glass_help: "Altura del vidrio esmerilado desde abajo, con un travesaño encima. 0 = ninguno",
    bt_skylight: "Ventana de techo", bt_awning: "Toldo", battery: "Sensor de batería (opcional)", battery_help: "Muestra un aviso cuando la batería está baja. Un sensor en % o un sensor binario de batería baja", facing: "La ventana mira hacia (°, opcional)", facing_help: "0 = norte, 90 = este, 180 = sur, 270 = oeste. Muestra cuándo el sol da en la ventana", tap_to_move: "Tocar la ventana para mover", tap_to_move_help: "Toca cualquier punto de la ventana y el riel más cercano se mueve allí", travel_time: "Tiempo de recorrido (segundos)", travel_time_help: "Cuánto dura un recorrido completo; la tela se desliza a esa velocidad. 0 = al instante", battery_low: "Aviso de batería por debajo de (%)", battery_low_help: "Para sensores de batería en %",
    window_ratio: "Forma de la ventana", wr_tall: "Alta (estándar)", wr_square: "Cuadrada", wr_landscape: "Apaisada (4:3)", wr_wide: "Ancha (2:1)", wr_custom: "Proporción propia", window_ratio_text: "Proporción propia (ancho:alto)", window_ratio_text_help: "Por ejemplo 3:4 o 16:9", window_panes: "Cristales", window_panes_help: "2 o 3 para cristales del mismo ancho, o anchos como 1:2:1. Vacío = un cristal. No se usa con dos persianas en una ventana",
    bt_card: "Igual que la tarjeta",
    bt_vertical: "Cortina de lamas verticales",
    bt_curtain: "Cortina", curtain_open: "La cortina se abre hacia", co_center: "Centro (dos partes)", co_left: "Izquierda", co_right: "Derecha",
    bt_venetian: "Veneciana", tilt: "Entidad de inclinación (opcional)", tilt_help: "Déjalo vacío para inclinar los rieles inferiores",
    blind_type: "Tipo de cortina", bt_pleated: "Plisado / nido de abeja", bt_roller: "Estor enrollable", bt_shutter: "Persiana enrollable", blind_type_help: "Define el aspecto: pliegues y cordones para plisados, tela lisa para un estor enrollable, lamas por fuera para una persiana",
    frame_style: "Marco de ventana", fs_realistic: "Realista", fs_simple: "Sencillo", frame_style_help: "Realista: marco, hoja y alféizar profundo. Sencillo: un marco fino",
    look: "Aspecto", cords: "Cordones", headrail: "Cabezal", pleats: "Pliegues", cords_help: "Cordones con pequeños pesos junto a la tela", headrail_help: "Una barra sobre la ventana de la que cuelga el estor", pleats_help: "Finas líneas horizontales en la tela, como un estor plisado o de nido de abeja",
    bottom_help: "Déjalo vacío para un estor que solo tiene riel superior",
    sky: "Cielo y tiempo",
    rain_drops: "Gotas en el cristal", rain_drops_help: "Gotas cuando llueve, copos cuando nieva, granizo cuando graniza",
    sun_glass: "El cristal sigue al sol", sun_glass_help: "La ventana muestra el cielo: azul claro de día, naranja al amanecer y al atardecer, azul oscuro de noche. Desactivado = el color del cristal de abajo", weather: "Tiempo (opcional)", weather_help: "Nubes, lluvia y niebla vuelven el cristal más gris, y la lluvia, la nieve y el granizo se ven en el cristal", glass_color: "Cristal", wall_color: "Pared",
    fabric_opacity: "Opacidad de la tela", fabric_opacity_help: "100 % = opaco. Menos deja ver la ventana, como una tela traslúcida",
    colors: "Colores", room_colors: "Colores propios para esta habitación", custom_colors: "Usar colores propios", custom_colors_help: "Elige colores parecidos a tus estores. Desactivado = colores del tema",
    fabric_color: "Tela", rail_color: "Rieles", frame_color: "Marco",
    general: "General", title: "Título del encabezado", show_header: "Mostrar encabezado de toda la casa", all_up: "Subir todo (script o escena)",
    all_down: "Bajar todo (script o escena)", rooms: "Habitaciones", addRoom: "Añadir habitación", room: "Habitación", name: "Nombre", icon: "Icono",
    floor: "Planta", bottom: "Riel inferior – cubierta o grupo (ambos estores)",
    top: "Riel superior – cubierta o grupo (ambos estores)", individual: "Dos estores en la ventana (opcional)",
    left_bottom: "Estor izquierdo – abajo", left_top: "Estor izquierdo – arriba", right_bottom: "Estor derecho – abajo",
    right_top: "Estor derecho – arriba", invert_top: "El riel superior indica 100 cuando está arriba del todo",
    invert_top_help: "Activado por defecto, para MotionBlinds. Desactívalo para estores como Hunter Douglas PowerView, cuyo riel superior indica 0 arriba del todo",
    invert_top_all: "Los rieles superiores indican 100 cuando están arriba del todo",
    invert_top_all_help: "Activado por defecto, para MotionBlinds. Desactívalo para Hunter Douglas PowerView. Se aplica a todas las habitaciones, y cada una puede cambiarlo",
    door: "Sensor de puerta o ventana", door_side: "La puerta está detrás de",
    side_both: "Ambos estores", side_left: "El estor izquierdo", side_right: "El estor derecho", buttons: "Botones",
    addButton: "Añadir botón", defaults: "Usar botones estándar (subir · parar · bajar)", noButtons: "Sin botones",
    btype: "El botón debe", t_script: "Ejecutar un script", t_scene: "Activar una escena", t_position: "Ir a una posición",
    t_stop: "Parar", t_entity: "Ejecutar una automatización o botón", script: "Script", scene: "Escena",
    entity: "Automatización o botón", pos_top: "Riel superior", pos_top_help: "0 = riel arriba del todo", pos_bottom: "Riel inferior",
    pos_bottom_help: "100 = estor arriba del todo, 0 = abajo del todo", door_side_help: "Solo este lado no bajará",
    floor_help: "Las habitaciones de la misma planta se agrupan bajo un título", door_check: "Bloquear si la puerta está abierta (baja el estor)",
    up: "Mover arriba", downMove: "Mover abajo", remove: "Eliminar",
    standardButtons: "Se usan los botones estándar: subir, parar y bajar.",
  },
  it: {
    mount: "Montaggio", mount_inside: "Nel vano finestra", mount_front: "Davanti al telaio",
    vent: "Griglia di aerazione (vetri)", vent_help: "Vetri con una griglia in alto, contati da sinistra, per esempio 2 o 1,2. Vuoto = nessuna",
    sill: "Davanzale", wall: "Parete intorno alla finestra", wall_help: "Un pezzo di parete con i lati del vano. Davanti al telaio la tenda è più larga della finestra", to_ceiling_help: "Con la parete: fino al soffitto", to_floor_help: "Con la parete: fino al pavimento, con battiscopa", to_ceiling: "Fino al soffitto", to_floor: "Fino al pavimento", frosted_glass: "Vetro satinato in basso (%)", frosted_glass_help: "Altezza del vetro satinato dal basso, con una traversa sopra. 0 = nessuno",
    bt_skylight: "Finestra da tetto", bt_awning: "Tenda da sole", battery: "Sensore batteria (facoltativo)", battery_help: "Mostra un avviso quando la batteria è scarica. Un sensore in % o un sensore binario di batteria scarica", facing: "Esposizione della finestra (°, facoltativo)", facing_help: "0 = nord, 90 = est, 180 = sud, 270 = ovest. Mostra quando il sole batte sulla finestra", tap_to_move: "Tocca la finestra per spostare", tap_to_move_help: "Tocca un punto qualsiasi della finestra e la barra più vicina si sposta lì", travel_time: "Tempo di corsa (secondi)", travel_time_help: "Quanto dura un movimento completo; il tessuto scorre a quella velocità. 0 = subito", battery_low: "Avviso batteria sotto (%)", battery_low_help: "Per sensori batteria in %",
    window_ratio: "Forma della finestra", wr_tall: "Alta (standard)", wr_square: "Quadrata", wr_landscape: "Orizzontale (4:3)", wr_wide: "Larga (2:1)", wr_custom: "Proporzione propria", window_ratio_text: "Proporzione propria (larghezza:altezza)", window_ratio_text_help: "Per esempio 3:4 o 16:9", window_panes: "Vetri", window_panes_help: "2 o 3 per vetri della stessa larghezza, o larghezze come 1:2:1. Vuoto = un vetro. Non usato con due tende in una finestra",
    bt_card: "Come la scheda",
    bt_vertical: "Tenda a bande verticali",
    bt_curtain: "Tenda", curtain_open: "La tenda si apre verso", co_center: "Centro (due teli)", co_left: "Sinistra", co_right: "Destra",
    bt_venetian: "Veneziana", tilt: "Entità di inclinazione (facoltativa)", tilt_help: "Lascia vuoto per inclinare i binari inferiori",
    blind_type: "Tipo di tenda", bt_pleated: "Plissé / a nido d’ape", bt_roller: "Tenda a rullo", bt_shutter: "Tapparella", blind_type_help: "Imposta l’aspetto: pieghe e cordini per le plissé, tessuto liscio per la tenda a rullo, stecche all’esterno per la tapparella",
    frame_style: "Telaio", fs_realistic: "Realistico", fs_simple: "Semplice", frame_style_help: "Realistico: telaio, anta e davanzale profondo. Semplice: una cornice sottile",
    look: "Aspetto", cords: "Cordini", headrail: "Cassonetto", pleats: "Pieghe", cords_help: "Cordini con piccoli pesi accanto al tessuto", headrail_help: "Una barra sopra la finestra a cui è appesa la tenda", pleats_help: "Sottili righe orizzontali nel tessuto, come una tenda plissé o a nido d’ape",
    bottom_help: "Lascia vuoto per una tenda con solo il binario superiore",
    sky: "Cielo e meteo",
    rain_drops: "Gocce sul vetro", rain_drops_help: "Gocce quando piove, fiocchi quando nevica, chicchi quando grandina",
    sun_glass: "Il vetro segue il sole", sun_glass_help: "La finestra mostra il cielo: azzurro di giorno, arancione all’alba e al tramonto, blu scuro di notte. Spento = il colore del vetro qui sotto", weather: "Meteo (facoltativo)", weather_help: "Nuvole, pioggia e nebbia rendono il vetro più grigio, e pioggia, neve e grandine si vedono sul vetro", glass_color: "Vetro", wall_color: "Parete",
    fabric_opacity: "Opacità del tessuto", fabric_opacity_help: "100% = oscurante. Meno lascia intravedere la finestra, come un tessuto filtrante",
    colors: "Colori", room_colors: "Colori propri per questa stanza", custom_colors: "Usa colori propri", custom_colors_help: "Scegli colori simili alle tue tende. Spento = colori del tema",
    fabric_color: "Tessuto", rail_color: "Binari", frame_color: "Telaio",
    general: "Generale", title: "Titolo dell'intestazione", show_header: "Mostra l'intestazione di tutta la casa", all_up: "Alza tutto (script o scena)",
    all_down: "Abbassa tutto (script o scena)", rooms: "Stanze", addRoom: "Aggiungi stanza", room: "Stanza", name: "Nome", icon: "Icona",
    floor: "Piano", bottom: "Binario inferiore – copertura o gruppo (entrambe le tende)",
    top: "Binario superiore – copertura o gruppo (entrambe le tende)", individual: "Due tende nella finestra (facoltativo)",
    left_bottom: "Tenda sinistra – sotto", left_top: "Tenda sinistra – sopra", right_bottom: "Tenda destra – sotto",
    right_top: "Tenda destra – sopra", invert_top: "Il binario superiore indica 100 quando è tutto in alto",
    invert_top_help: "Attivo per impostazione predefinita, per MotionBlinds. Disattivalo per tende come Hunter Douglas PowerView, il cui binario superiore indica 0 tutto in alto",
    invert_top_all: "I binari superiori indicano 100 quando sono tutto in alto",
    invert_top_all_help: "Attivo per impostazione predefinita, per MotionBlinds. Disattivalo per Hunter Douglas PowerView. Vale per ogni stanza, e ogni stanza può cambiarlo",
    door: "Sensore porta o finestra", door_side: "La porta è dietro",
    side_both: "Entrambe le tende", side_left: "La tenda sinistra", side_right: "La tenda destra", buttons: "Pulsanti",
    addButton: "Aggiungi pulsante", defaults: "Usa i pulsanti standard (su · stop · giù)", noButtons: "Nessun pulsante",
    btype: "Il pulsante deve", t_script: "Eseguire uno script", t_scene: "Attivare una scena", t_position: "Andare a una posizione",
    t_stop: "Fermare", t_entity: "Eseguire un'automazione o un pulsante", script: "Script", scene: "Scena",
    entity: "Automazione o pulsante", pos_top: "Binario superiore", pos_top_help: "0 = binario tutto in alto", pos_bottom: "Binario inferiore",
    pos_bottom_help: "100 = tenda tutta alzata, 0 = tutta abbassata", door_side_help: "Solo questo lato non scenderà",
    floor_help: "Le stanze dello stesso piano sono raggruppate sotto un titolo", door_check: "Blocca se la porta è aperta (abbassa la tenda)",
    up: "Sposta su", downMove: "Sposta giù", remove: "Rimuovi",
    standardButtons: "Vengono usati i pulsanti standard: su, stop e giù.",
  },
  pl: {
    mount: "Montaż", mount_inside: "We wnęce okna", mount_front: "Przed ramą",
    vent: "Kratka wentylacyjna (szyby)", vent_help: "Szyby z kratką u góry, liczone od lewej, np. 2 lub 1,2. Puste = brak",
    sill: "Parapet", wall: "Ściana wokół okna", wall_help: "Kawałek ściany z bokami wnęki okna. Przed ramą roleta jest szersza niż okno", to_ceiling_help: "Ze ścianą: do sufitu", to_floor_help: "Ze ścianą: do podłogi, z listwą przypodłogową", to_ceiling: "Do sufitu", to_floor: "Do podłogi", frosted_glass: "Szkło matowe na dole (%)", frosted_glass_help: "Wysokość szkła matowego od dołu, z poprzeczką nad nim. 0 = brak",
    bt_skylight: "Okno dachowe", bt_awning: "Markiza", battery: "Czujnik baterii (opcjonalnie)", battery_help: "Pokazuje ostrzeżenie przy słabej baterii. Czujnik w % lub czujnik binarny słabej baterii", facing: "Okno skierowane na (°, opcjonalnie)", facing_help: "0 = północ, 90 = wschód, 180 = południe, 270 = zachód. Pokazuje, kiedy słońce świeci w okno", tap_to_move: "Dotknij okna, aby przesunąć", tap_to_move_help: "Dotknij dowolnego miejsca w oknie, a najbliższa listwa przesunie się tam", travel_time: "Czas przejazdu (sekundy)", travel_time_help: "Ile trwa pełny ruch; materiał przesuwa się z tą prędkością. 0 = od razu", battery_low: "Ostrzeżenie o baterii poniżej (%)", battery_low_help: "Dla czujników baterii w %",
    window_ratio: "Kształt okna", wr_tall: "Wysokie (standard)", wr_square: "Kwadratowe", wr_landscape: "Poziome (4:3)", wr_wide: "Szerokie (2:1)", wr_custom: "Własne proporcje", window_ratio_text: "Własne proporcje (szerokość:wysokość)", window_ratio_text_help: "Na przykład 3:4 lub 16:9", window_panes: "Szyby", window_panes_help: "2 lub 3 dla szyb tej samej szerokości albo szerokości jak 1:2:1. Puste = jedna szyba. Nieużywane przy dwóch roletach w jednym oknie",
    bt_card: "Jak karta",
    bt_vertical: "Żaluzja pionowa",
    bt_curtain: "Zasłona", curtain_open: "Zasłona otwiera się w", co_center: "Środek (dwie połowy)", co_left: "Lewo", co_right: "Prawo",
    bt_venetian: "Żaluzja", tilt: "Encja nachylenia (opcjonalnie)", tilt_help: "Zostaw puste, aby nachylać dolne listwy",
    blind_type: "Rodzaj osłony", bt_pleated: "Plisa / plaster miodu", bt_roller: "Roleta materiałowa", bt_shutter: "Roleta zewnętrzna", blind_type_help: "Ustawia wygląd: plisy i linki dla plis, gładka tkanina dla rolety, lamele na zewnątrz okna dla rolety zewnętrznej",
    frame_style: "Rama okna", fs_realistic: "Realistyczna", fs_simple: "Prosta", frame_style_help: "Realistyczna: ościeżnica, skrzydło i głęboki parapet. Prosta: cienka rama",
    look: "Wygląd", cords: "Linki", headrail: "Profil górny", pleats: "Plisy", cords_help: "Linki z małymi obciążnikami obok tkaniny", headrail_help: "Profil nad oknem, na którym wisi roleta", pleats_help: "Cienkie poziome linie w tkaninie, jak w plisie lub rolecie typu plaster miodu",
    bottom_help: "Zostaw puste dla rolety, która ma tylko górną listwę",
    sky: "Niebo i pogoda",
    rain_drops: "Krople na szybie", rain_drops_help: "Krople przy deszczu, płatki przy śniegu, grad przy gradzie",
    sun_glass: "Szyba podąża za słońcem", sun_glass_help: "Okno pokazuje niebo: jasnoniebieskie w dzień, pomarańczowe o wschodzie i zachodzie słońca, granatowe w nocy. Wyłączone = kolor szyby poniżej", weather: "Pogoda (opcjonalnie)", weather_help: "Chmury, deszcz i mgła sprawiają, że szyba jest bardziej szara, a deszcz, śnieg i grad widać na szybie", glass_color: "Szyba", wall_color: "Ściana",
    fabric_opacity: "Krycie tkaniny", fabric_opacity_help: "100% = zaciemniająca. Mniej pozwala prześwitywać oknu, jak tkanina przepuszczająca światło",
    colors: "Kolory", room_colors: "Własne kolory dla tego pomieszczenia", custom_colors: "Użyj własnych kolorów", custom_colors_help: "Wybierz kolory podobne do Twoich rolet. Wyłączone = kolory motywu",
    fabric_color: "Tkanina", rail_color: "Listwy", frame_color: "Rama",
    general: "Ogólne", title: "Tytuł nagłówka", show_header: "Pokaż nagłówek całego domu", all_up: "Wszystkie w górę (skrypt lub scena)",
    all_down: "Wszystkie w dół (skrypt lub scena)", rooms: "Pomieszczenia", addRoom: "Dodaj pomieszczenie", room: "Pomieszczenie", name: "Nazwa", icon: "Ikona",
    floor: "Piętro", bottom: "Dolna listwa – osłona lub grupa (obie rolety)",
    top: "Górna listwa – osłona lub grupa (obie rolety)", individual: "Dwie rolety w oknie (opcjonalnie)",
    left_bottom: "Lewa roleta – dół", left_top: "Lewa roleta – góra", right_bottom: "Prawa roleta – dół",
    right_top: "Prawa roleta – góra", invert_top: "Górna listwa zgłasza 100, gdy jest na samej górze",
    invert_top_help: "Domyślnie włączone, dla MotionBlinds. Wyłącz dla rolet takich jak Hunter Douglas PowerView, w których górna listwa zgłasza 0 na samej górze",
    invert_top_all: "Górne listwy zgłaszają 100, gdy są na samej górze",
    invert_top_all_help: "Domyślnie włączone, dla MotionBlinds. Wyłącz dla Hunter Douglas PowerView. Dotyczy każdego pomieszczenia, a każde może to zmienić",
    door: "Czujnik drzwi lub okna", door_side: "Drzwi są za",
    side_both: "Obiema roletami", side_left: "Lewą roletą", side_right: "Prawą roletą", buttons: "Przyciski",
    addButton: "Dodaj przycisk", defaults: "Użyj standardowych przycisków (góra · stop · dół)", noButtons: "Brak przycisków",
    btype: "Przycisk ma", t_script: "Uruchomić skrypt", t_scene: "Aktywować scenę", t_position: "Ustawić pozycję",
    t_stop: "Zatrzymać", t_entity: "Uruchomić automatyzację lub przycisk", script: "Skrypt", scene: "Scena",
    entity: "Automatyzacja lub przycisk", pos_top: "Górna listwa", pos_top_help: "0 = listwa na samej górze", pos_bottom: "Dolna listwa",
    pos_bottom_help: "100 = roleta całkiem w górze, 0 = całkiem w dole", door_side_help: "Tylko ta strona nie zjedzie w dół",
    floor_help: "Pomieszczenia z tego samego piętra są pod jednym nagłówkiem", door_check: "Blokuj, gdy drzwi są otwarte (opuszcza roletę)",
    up: "Przesuń w górę", downMove: "Przesuń w dół", remove: "Usuń",
    standardButtons: "Używane są standardowe przyciski: góra, stop i dół.",
  },
  sv: {
    mount: "Montering", mount_inside: "Inne i fönsternischen", mount_front: "Framför karmen",
    vent: "Ventilationsgaller (rutor)", vent_help: "Rutor med ett galler upptill, räknat från vänster, till exempel 2 eller 1,2. Tomt = inget",
    sill: "Fönsterbräda", wall: "Vägg runt fönstret", wall_help: "En bit vägg med sidorna av fönsternischen. Framför karmen är gardinen bredare än fönstret", to_ceiling_help: "Med väggen: upp till taket", to_floor_help: "Med väggen: ner till golvet, med golvlist", to_ceiling: "Upp till taket", to_floor: "Ner till golvet", frosted_glass: "Frostat glas nedtill (%)", frosted_glass_help: "Höjden på det frostade glaset från botten, med en tvärpost ovanför. 0 = inget",
    bt_skylight: "Takfönster", bt_awning: "Markis", battery: "Batterisensor (valfri)", battery_help: "Visar en varning när batteriet är lågt. En sensor i % eller en binär sensor för lågt batteri", facing: "Fönstret vetter mot (°, valfritt)", facing_help: "0 = norr, 90 = öster, 180 = söder, 270 = väster. Visar när solen skiner på fönstret", tap_to_move: "Tryck på fönstret för att flytta", tap_to_move_help: "Tryck var som helst i fönstret så flyttas närmaste skena dit", travel_time: "Gångtid (sekunder)", travel_time_help: "Hur lång tid en hel rörelse tar; tyget glider med i den takten. 0 = direkt", battery_low: "Batterivarning under (%)", battery_low_help: "För batterisensorer i %",
    window_ratio: "Fönstrets form", wr_tall: "Högt (standard)", wr_square: "Kvadratiskt", wr_landscape: "Liggande (4:3)", wr_wide: "Brett (2:1)", wr_custom: "Eget förhållande", window_ratio_text: "Eget förhållande (bredd:höjd)", window_ratio_text_help: "Till exempel 3:4 eller 16:9", window_panes: "Glasrutor", window_panes_help: "2 eller 3 för lika breda rutor, eller bredder som 1:2:1. Tomt = en ruta. Används inte med två gardiner i ett fönster",
    bt_card: "Samma som kortet",
    bt_vertical: "Lamellgardin",
    bt_curtain: "Gardin", curtain_open: "Gardinen öppnas åt", co_center: "Mitten (två halvor)", co_left: "Vänster", co_right: "Höger",
    bt_venetian: "Persienn", tilt: "Lutningsentitet (valfri)", tilt_help: "Lämna tomt för att luta de nedre skenorna",
    blind_type: "Typ av gardin", bt_pleated: "Plissé / bikaka", bt_roller: "Rullgardin", bt_shutter: "Rulljalusi", blind_type_help: "Styr utseendet: veck och snören för plissé, slätt tyg för rullgardin, lameller utanför fönstret för rulljalusi",
    frame_style: "Fönsterkarm", fs_realistic: "Realistisk", fs_simple: "Enkel", frame_style_help: "Realistisk: karm, båge och djup fönsterbänk. Enkel: en tunn ram",
    look: "Utseende", cords: "Snören", headrail: "Överlist", pleats: "Veck", cords_help: "Snören med små vikter bredvid tyget", headrail_help: "En list ovanför fönstret som gardinen hänger i", pleats_help: "Fina vågräta linjer i tyget, som en plissé- eller bikakegardin",
    bottom_help: "Lämna tomt för en gardin som bara har en övre skena",
    sky: "Himmel och väder",
    rain_drops: "Droppar på glaset", rain_drops_help: "Regndroppar när det regnar, snöflingor när det snöar, hagelkorn vid hagel",
    sun_glass: "Glaset följer solen", sun_glass_help: "Fönstret visar himlen: ljusblått på dagen, orange vid soluppgång och solnedgång, mörkblått på natten. Av = glasfärgen nedan", weather: "Väder (valfritt)", weather_help: "Moln, regn och dimma gör glaset gråare, och regn, snö och hagel syns på glaset", glass_color: "Glas", wall_color: "Vägg",
    fabric_opacity: "Tygets täckning", fabric_opacity_help: "100 % = mörkläggande. Lägre låter fönstret skina igenom, som ett ljusgenomsläppligt tyg",
    colors: "Färger", room_colors: "Egna färger för det här rummet", custom_colors: "Använd egna färger", custom_colors_help: "Välj färger som liknar dina egna gardiner. Av = temats färger",
    fabric_color: "Tyg", rail_color: "Skenor", frame_color: "Ram",
    general: "Allmänt", title: "Rubrik", show_header: "Visa raden för hela huset", all_up: "Alla upp (skript eller scen)",
    all_down: "Alla ner (skript eller scen)", rooms: "Rum", addRoom: "Lägg till rum", room: "Rum", name: "Namn", icon: "Ikon",
    floor: "Våning", bottom: "Nedre skena – gardin eller gardingrupp (båda gardinerna)",
    top: "Övre skena – gardin eller gardingrupp (båda gardinerna)", individual: "Två gardiner i fönstret (valfritt)",
    left_bottom: "Vänster gardin – nedre", left_top: "Vänster gardin – övre", right_bottom: "Höger gardin – nedre",
    right_top: "Höger gardin – övre", invert_top: "Övre skenan rapporterar 100 när den är högst upp",
    invert_top_help: "På som standard, för MotionBlinds. Stäng av det för gardiner som Hunter Douglas PowerView, där övre skenan rapporterar 0 högst upp",
    invert_top_all: "Övre skenor rapporterar 100 när de är högst upp",
    invert_top_all_help: "På som standard, för MotionBlinds. Stäng av det för Hunter Douglas PowerView. Gäller alla rum, och varje rum kan ändra det",
    door: "Dörr- eller fönstersensor", door_side: "Dörren sitter bakom",
    side_both: "Båda gardinerna", side_left: "Vänster gardin", side_right: "Höger gardin", buttons: "Knappar",
    addButton: "Lägg till knapp", defaults: "Använd standardknappar (upp · stopp · ner)", noButtons: "Inga knappar",
    btype: "Knappen ska", t_script: "Köra ett skript", t_scene: "Aktivera en scen", t_position: "Åka till en position",
    t_stop: "Stoppa", t_entity: "Köra en automation eller knapp", script: "Skript", scene: "Scen",
    entity: "Automation eller knapp", pos_top: "Övre skena", pos_top_help: "0 = skenan högst upp", pos_bottom: "Nedre skena",
    pos_bottom_help: "100 = gardinen helt uppe, 0 = helt nere", door_side_help: "Bara den sidan hindras från att åka ner",
    floor_help: "Rum på samma våning samlas under en rubrik", door_check: "Spärra när dörren är öppen (kör gardinen ner)",
    up: "Flytta upp", downMove: "Flytta ner", remove: "Ta bort",
    standardButtons: "Standardknapparna används: upp, stopp och ner.",
  },
  nb: {
    mount: "Montering", mount_inside: "Inne i vindusåpningen", mount_front: "Foran karmen",
    vent: "Ventilasjonsrist (ruter)", vent_help: "Ruter med en rist øverst, regnet fra venstre, for eksempel 2 eller 1,2. Tomt = ingen",
    sill: "Vinduskarm", wall: "Vegg rundt vinduet", wall_help: "Et stykke vegg med sidene av vindusåpningen. Foran karmen er gardinen bredere enn vinduet", to_ceiling_help: "Med veggen: opp til taket", to_floor_help: "Med veggen: ned til gulvet, med gulvlist", to_ceiling: "Opp til taket", to_floor: "Ned til gulvet", frosted_glass: "Matt glass nederst (%)", frosted_glass_help: "Høyden på det matte glasset fra bunnen, med en tverrpost over. 0 = ingen",
    bt_skylight: "Takvindu", bt_awning: "Markise", battery: "Batterisensor (valgfri)", battery_help: "Viser en advarsel når batteriet er lavt. En sensor i % eller en binær sensor for lavt batteri", facing: "Vinduet vender mot (°, valgfritt)", facing_help: "0 = nord, 90 = øst, 180 = sør, 270 = vest. Viser når solen skinner på vinduet", tap_to_move: "Trykk på vinduet for å flytte", tap_to_move_help: "Trykk hvor som helst i vinduet, så flytter nærmeste skinne seg dit", travel_time: "Kjøretid (sekunder)", travel_time_help: "Hvor lang tid en hel bevegelse tar; stoffet glir med i det tempoet. 0 = med en gang", battery_low: "Batterivarsel under (%)", battery_low_help: "For batterisensorer i %",
    window_ratio: "Vinduets form", wr_tall: "Høyt (standard)", wr_square: "Kvadratisk", wr_landscape: "Liggende (4:3)", wr_wide: "Bredt (2:1)", wr_custom: "Eget forhold", window_ratio_text: "Eget forhold (bredde:høyde)", window_ratio_text_help: "For eksempel 3:4 eller 16:9", window_panes: "Glassruter", window_panes_help: "2 eller 3 for like brede ruter, eller bredder som 1:2:1. Tomt = én rute. Brukes ikke med to gardiner i ett vindu",
    bt_card: "Samme som kortet",
    bt_vertical: "Vertikal lamellgardin",
    bt_curtain: "Gardin", curtain_open: "Gardinen åpnes mot", co_center: "Midten (to halvdeler)", co_left: "Venstre", co_right: "Høyre",
    bt_venetian: "Persienne", tilt: "Vippe-entitet (valgfri)", tilt_help: "La stå tomt for å vippe de nedre skinnene",
    blind_type: "Type gardin", bt_pleated: "Plissé / bikake", bt_roller: "Rullegardin", bt_shutter: "Rullesjalusi", blind_type_help: "Bestemmer utseendet: plissé og snorer for plissé, glatt stoff for rullegardin, lameller utenfor vinduet for rullesjalusi",
    frame_style: "Vinduskarm", fs_realistic: "Realistisk", fs_simple: "Enkel", frame_style_help: "Realistisk: karm, ramme og dyp vinduskarm. Enkel: en tynn ramme",
    look: "Utseende", cords: "Snorer", headrail: "Overlist", pleats: "Plissé", cords_help: "Snorer med små lodd ved siden av stoffet", headrail_help: "En list over vinduet som gardinen henger i", pleats_help: "Fine vannrette linjer i stoffet, som en plissé- eller bikakegardin",
    bottom_help: "La stå tomt for en gardin som bare har en øvre skinne",
    sky: "Himmel og vær",
    rain_drops: "Dråper på glasset", rain_drops_help: "Regndråper når det regner, snøfnugg når det snør, haglkorn ved hagl",
    sun_glass: "Glasset følger solen", sun_glass_help: "Vinduet viser himmelen: lyseblått om dagen, oransje ved soloppgang og solnedgang, mørkeblått om natten. Av = glassfargen nedenfor", weather: "Vær (valgfritt)", weather_help: "Skyer, regn og tåke gjør glasset gråere, og regn, snø og hagl vises på glasset", glass_color: "Glass", wall_color: "Vegg",
    fabric_opacity: "Stoffets dekkevne", fabric_opacity_help: "100 % = mørklegging. Lavere lar vinduet skinne gjennom, som et lysgjennomslippelig stoff",
    colors: "Farger", room_colors: "Egne farger for dette rommet", custom_colors: "Bruk egne farger", custom_colors_help: "Velg farger som ligner dine egne gardiner. Av = temaets farger",
    fabric_color: "Stoff", rail_color: "Skinner", frame_color: "Ramme",
    general: "Generelt", title: "Overskrift", show_header: "Vis linjen for hele huset", all_up: "Alle opp (skript eller scene)",
    all_down: "Alle ned (skript eller scene)", rooms: "Rom", addRoom: "Legg til rom", room: "Rom", name: "Navn", icon: "Ikon",
    floor: "Etasje", bottom: "Nedre skinne – gardin eller gardingruppe (begge gardinene)",
    top: "Øvre skinne – gardin eller gardingruppe (begge gardinene)", individual: "To gardiner i vinduet (valgfritt)",
    left_bottom: "Venstre gardin – nederst", left_top: "Venstre gardin – øverst", right_bottom: "Høyre gardin – nederst",
    right_top: "Høyre gardin – øverst", invert_top: "Øvre skinne melder 100 når den er helt oppe",
    invert_top_help: "Slått på som standard, for MotionBlinds. Slå det av for gardiner som Hunter Douglas PowerView, der øvre skinne melder 0 helt oppe",
    invert_top_all: "Øvre skinner melder 100 når de er helt oppe",
    invert_top_all_help: "Slått på som standard, for MotionBlinds. Slå det av for Hunter Douglas PowerView. Gjelder alle rom, og hvert rom kan endre det",
    door: "Dør- eller vindussensor", door_side: "Døren sitter bak",
    side_both: "Begge gardinene", side_left: "Venstre gardin", side_right: "Høyre gardin", buttons: "Knapper",
    addButton: "Legg til knapp", defaults: "Bruk standardknapper (opp · stopp · ned)", noButtons: "Ingen knapper",
    btype: "Knappen skal", t_script: "Kjøre et skript", t_scene: "Aktivere en scene", t_position: "Kjøre til en posisjon",
    t_stop: "Stoppe", t_entity: "Kjøre en automasjon eller knapp", script: "Skript", scene: "Scene",
    entity: "Automasjon eller knapp", pos_top: "Øvre skinne", pos_top_help: "0 = skinnen helt oppe", pos_bottom: "Nedre skinne",
    pos_bottom_help: "100 = gardinen helt oppe, 0 = helt nede", door_side_help: "Bare den siden hindres i å kjøre ned",
    floor_help: "Rom i samme etasje samles under én overskrift", door_check: "Sperr når døren er åpen (kjører gardinen ned)",
    up: "Flytt opp", downMove: "Flytt ned", remove: "Fjern",
    standardButtons: "Standardknappene brukes: opp, stopp og ned.",
  },
  pt: {
    mount: "Montagem", mount_inside: "Dentro do vão", mount_front: "À frente do caixilho",
    vent: "Grelha de ventilação (vidros)", vent_help: "Vidros com uma grelha em cima, contados da esquerda, por exemplo 2 ou 1,2. Vazio = nenhuma",
    sill: "Parapeito", wall: "Parede à volta da janela", wall_help: "Um pedaço de parede com os lados do vão. À frente do caixilho, a persiana é mais larga do que a janela", to_ceiling_help: "Com a parede: até ao teto", to_floor_help: "Com a parede: até ao chão, com rodapé", to_ceiling: "Até ao teto", to_floor: "Até ao chão", frosted_glass: "Vidro fosco em baixo (%)", frosted_glass_help: "Altura do vidro fosco a partir de baixo, com uma travessa por cima. 0 = nenhum",
    bt_skylight: "Janela de telhado", bt_awning: "Toldo", battery: "Sensor de bateria (opcional)", battery_help: "Mostra um aviso quando a bateria está fraca. Um sensor em % ou um sensor binário de bateria fraca", facing: "A janela está virada a (°, opcional)", facing_help: "0 = norte, 90 = este, 180 = sul, 270 = oeste. Mostra quando o sol bate na janela", tap_to_move: "Tocar na janela para mover", tap_to_move_help: "Toque em qualquer ponto da janela e o trilho mais próximo move-se para lá", travel_time: "Tempo de percurso (segundos)", travel_time_help: "Quanto demora um movimento completo; o tecido desliza a essa velocidade. 0 = de imediato", battery_low: "Aviso de bateria abaixo de (%)", battery_low_help: "Para sensores de bateria em %",
    window_ratio: "Forma da janela", wr_tall: "Alta (padrão)", wr_square: "Quadrada", wr_landscape: "Horizontal (4:3)", wr_wide: "Larga (2:1)", wr_custom: "Proporção própria", window_ratio_text: "Proporção própria (largura:altura)", window_ratio_text_help: "Por exemplo 3:4 ou 16:9", window_panes: "Vidros", window_panes_help: "2 ou 3 para vidros da mesma largura, ou larguras como 1:2:1. Vazio = um vidro. Não usado com duas cortinas numa janela",
    bt_card: "Igual ao cartão",
    bt_vertical: "Lâminas verticais",
    bt_curtain: "Cortina", curtain_open: "A cortina abre para", co_center: "Centro (duas partes)", co_left: "Esquerda", co_right: "Direita",
    bt_venetian: "Persiana veneziana", tilt: "Entidade de inclinação (opcional)", tilt_help: "Deixe vazio para inclinar as calhas inferiores",
    blind_type: "Tipo de cortina", bt_pleated: "Plissada / alveolar", bt_roller: "Estore de rolo", bt_shutter: "Estore exterior", blind_type_help: "Define o aspeto: pregas e cordões para plissadas, tecido liso para um estore de rolo, lâminas por fora da janela para um estore exterior",
    frame_style: "Caixilho", fs_realistic: "Realista", fs_simple: "Simples", frame_style_help: "Realista: aro, folha e peitoril fundo. Simples: um aro fino",
    look: "Aspeto", cords: "Cordões", headrail: "Calha superior", pleats: "Pregas", cords_help: "Cordões com pequenos pesos ao lado do tecido", headrail_help: "Uma calha por cima da janela de onde pende a persiana", pleats_help: "Linhas horizontais finas no tecido, como numa persiana plissada ou alveolar",
    bottom_help: "Deixe vazio para uma persiana que só tem calha superior",
    sky: "Céu e meteorologia",
    rain_drops: "Gotas no vidro", rain_drops_help: "Gotas quando chove, flocos quando neva, granizo quando cai granizo",
    sun_glass: "O vidro segue o sol", sun_glass_help: "A janela mostra o céu: azul-claro de dia, laranja ao nascer e ao pôr do sol, azul-escuro à noite. Desligado = a cor do vidro abaixo", weather: "Meteorologia (opcional)", weather_help: "Nuvens, chuva e nevoeiro tornam o vidro mais cinzento, e a chuva, a neve e o granizo veem-se no vidro", glass_color: "Vidro", wall_color: "Parede",
    fabric_opacity: "Opacidade do tecido", fabric_opacity_help: "100% = blackout. Menos deixa ver a janela, como um tecido translúcido",
    colors: "Cores", room_colors: "Cores próprias para esta divisão", custom_colors: "Usar cores próprias", custom_colors_help: "Escolha cores parecidas com as suas persianas. Desligado = cores do tema",
    fabric_color: "Tecido", rail_color: "Calhas", frame_color: "Caixilho",
    general: "Geral", title: "Título do cabeçalho", show_header: "Mostrar cabeçalho da casa inteira", all_up: "Subir tudo (script ou cena)",
    all_down: "Descer tudo (script ou cena)", rooms: "Divisões", addRoom: "Adicionar divisão", room: "Divisão", name: "Nome", icon: "Ícone",
    floor: "Piso", bottom: "Calha inferior – cobertura ou grupo (ambas as persianas)",
    top: "Calha superior – cobertura ou grupo (ambas as persianas)", individual: "Duas persianas na janela (opcional)",
    left_bottom: "Persiana esquerda – em baixo", left_top: "Persiana esquerda – em cima", right_bottom: "Persiana direita – em baixo",
    right_top: "Persiana direita – em cima", invert_top: "A calha superior indica 100 quando está no topo",
    invert_top_help: "Ativo por defeito, para MotionBlinds. Desative para persianas como Hunter Douglas PowerView, cuja calha superior indica 0 no topo",
    invert_top_all: "As calhas superiores indicam 100 quando estão no topo",
    invert_top_all_help: "Ativo por defeito, para MotionBlinds. Desative para Hunter Douglas PowerView. Aplica-se a todas as divisões, e cada uma pode alterá-lo",
    door: "Sensor de porta ou janela", door_side: "A porta está atrás de",
    side_both: "Ambas as persianas", side_left: "Persiana esquerda", side_right: "Persiana direita", buttons: "Botões",
    addButton: "Adicionar botão", defaults: "Usar botões padrão (subir · parar · descer)", noButtons: "Sem botões",
    btype: "O botão deve", t_script: "Executar um script", t_scene: "Ativar uma cena", t_position: "Ir para uma posição",
    t_stop: "Parar", t_entity: "Executar uma automação ou botão", script: "Script", scene: "Cena",
    entity: "Automação ou botão", pos_top: "Calha superior", pos_top_help: "0 = calha no topo", pos_bottom: "Calha inferior",
    pos_bottom_help: "100 = persiana toda em cima, 0 = toda em baixo", door_side_help: "Só este lado não desce",
    floor_help: "Divisões do mesmo piso ficam sob um título", door_check: "Bloquear com a porta aberta (desce a persiana)",
    up: "Mover para cima", downMove: "Mover para baixo", remove: "Remover",
    standardButtons: "São usados os botões padrão: subir, parar e descer.",
  },
};
EDITOR_STRINGS.no = EDITOR_STRINGS.nn = EDITOR_STRINGS.nb;

async function ensureHaForm() {
  if (customElements.get("ha-form") && customElements.get("ha-entity-picker")) return;
  try {
    const helpers = await window.loadCardHelpers();
    const card = await helpers.createCardElement({ type: "entities", entities: [] });
    await card.constructor.getConfigElement();
  } catch (_) { /* older frontends load ha-form on their own */ }
}

// Editor: window_ratio as a choice (a preset, or "custom" with the ratio in its own field) and window_panes as text.
const RATIO_CHOICES = ["tall", "square", "landscape", "wide", "custom"];
const ratioChoice = v => v === undefined ? undefined : RATIO_CHOICES.includes(v) && v !== "custom" ? v : "custom";
const ratioText = v => v === undefined || RATIO_CHOICES.includes(v) ? "" : String(v);
const panesText = v => v === undefined ? "" : Array.isArray(v) ? v.join(":") : String(v);
const panesValue = v => { const t = String(v == null ? "" : v).trim(); return !t ? undefined : /^\d+$/.test(t) ? +t : t; };

class WindowCoverCardEditor extends HTMLElement {
  setConfig(config) {
    if (this._lastFired && JSON.stringify(config) === this._lastFired) return; // our own change coming back
    this._config = JSON.parse(JSON.stringify(config || {}));
    if (!Array.isArray(this._config.rooms)) this._config.rooms = [];
    if (!this._open) this._open = new Set([0]);
    this._render();
  }
  set hass(hass) {
    this._hass = hass;
    if (this.shadowRoot) /** @type {NodeListOf<HaForm>} */ (this.shadowRoot.querySelectorAll("ha-form")).forEach(f => { f.hass = hass; });
  }
  connectedCallback() { ensureHaForm().then(() => this._render()); }

  get _lang() { return String((this._hass && ((this._hass.locale && this._hass.locale.language) || this._hass.language)) || "en").slice(0, 2); }
  get _t() { return EDITOR_STRINGS[this._lang] || EDITOR_STRINGS.en; }
  get _cardT() { return CARD_STRINGS[String(this._config.language || this._lang).slice(0, 2)] || CARD_STRINGS.en; } // the card's own texts

  _fire() {
    const c = JSON.parse(JSON.stringify(this._config));
    this._lastFired = JSON.stringify(c);
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: c }, bubbles: true, composed: true }));
  }

  // ---------- colours ----------
  // Data for the colour fields of the card (target = card) or of a room (target = room, card = card).
  _colorData(target, card) {
    const on = hasOwnStyle(target);
    const d = { custom_colors: on };
    COLOR_KEYS.forEach(([k]) => { d[k] = toRgb(target[k] !== undefined ? target[k] : card && card[k], k); });
    d.fabric_opacity = fabricOpacity(target.fabric_opacity !== undefined ? target.fabric_opacity : card && card.fabric_opacity);
    return d;
  }
  _colorSchema(title, target) {
    const on = hasOwnStyle(target);
    return { type: "expandable", name: title, flatten: true, title: this._t[title], expanded: on, schema: [
      { name: "custom_colors", selector: { boolean: {} } },
      ...(on ? [{ type: "grid", name: "", schema: COLOR_KEYS.map(([k]) => ({ name: k, selector: { color_rgb: {} } })) },
        { name: "fabric_opacity", selector: { number: { min: 10, max: 100, step: 5, mode: "slider", unit_of_measurement: "%" } } }] : []),
    ] };
  }
  // Store the colours from form values v. Returns true when the colour switch changed (the form needs redrawing).
  _saveColors(target, v, card) {
    const was = hasOwnStyle(target);
    if (!v.custom_colors) { STYLE_KEYS.forEach(k => delete target[k]); return was; }
    const op = was ? fabricOpacity(v.fabric_opacity) : fabricOpacity(target.fabric_opacity !== undefined ? target.fabric_opacity : card && card.fabric_opacity);
    if (op < 100) target.fabric_opacity = op; else if (card && card.fabric_opacity !== undefined) target.fabric_opacity = 100; else delete target.fabric_opacity;
    COLOR_KEYS.forEach(([k]) => {
      const cur = target[k] !== undefined ? target[k] : card && card[k];
      const keepTyped = !was && cur !== undefined && !/^#[0-9a-f]{6}$/i.test(String(cur));
      target[k] = Array.isArray(v[k]) && was ? toHex(v[k]) : keepTyped ? cur : toHex(toRgb(cur, k));
    });
    return !was;
  }

  _form(data, schema, onChange) {
    const f = document.createElement("ha-form");
    f.hass = this._hass; f.data = data; f.schema = schema;
    f.computeLabel = s => this._t[s.name] || s.label || s.name;
    f.computeHelper = s => this._t[`${s.name}_help`];
    f.addEventListener("value-changed", ev => { ev.stopPropagation(); onChange(/** @type {CustomEvent} */ (ev).detail.value); });
    return f;
  }

  _render() {
    if (!this._config) return;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    const t = this._t, c = this._config, root = this.shadowRoot;
    root.innerHTML = `${styleFor(root, WindowCoverCardEditor)}
      <div class="section"><div class="heading">${esc(t.general)}</div><div data-general></div></div>
      <div class="section"><div class="heading">${esc(t.rooms)}</div><div data-rooms></div>
        <button class="add" data-act="addRoom"><ha-icon icon="mdi:plus"></ha-icon>${esc(t.addRoom)}</button></div>`;

    const general = this._form(
      { title: c.title, show_header: c.show_header !== undefined ? c.show_header : c.rooms.length > 1, all_up: c.all_up, all_down: c.all_down, invert_top_all: invertTopDefault(c), tap_to_move: c.tap_to_move !== false, travel_time: c.travel_time !== undefined ? +c.travel_time : 15, battery_low: c.battery_low !== undefined ? +c.battery_low : 20, sun_glass: sunGlassOn(c), weather: c.weather, ...Object.fromEntries(LOOK_KEYS.map(k => [k, lookOn(c, {}, k)])), frame_style: frameStyle(c, {}), window_ratio: ratioChoice(c.window_ratio) || "tall", frosted_glass: frostedPct(c, {}), mount: c.mount === "front" ? "front" : "inside",
        vent: c.vent === undefined ? "" : Array.isArray(c.vent) ? c.vent.join(",") : String(c.vent), window_ratio_text: ratioText(c.window_ratio), window_panes: panesText(c.window_panes), blind_type: blindType(c, {}), curtain_open: curtainOpen(c, {}), rain_drops: c.rain_drops !== false, ...this._colorData(c) },
      [
        { name: "title", selector: { text: {} } },
        { name: "show_header", selector: { boolean: {} } },
        { type: "grid", name: "", schema: [
          { name: "all_up", selector: { entity: { domain: ["script", "scene"] } } },
          { name: "all_down", selector: { entity: { domain: ["script", "scene"] } } },
        ] },
        { name: "invert_top_all", selector: { boolean: {} } },
        { name: "tap_to_move", selector: { boolean: {} } },
        { type: "grid", name: "", schema: [
          { name: "travel_time", selector: { number: { min: 0, max: 120, step: 1, mode: "box", unit_of_measurement: "s" } } },
          { name: "battery_low", selector: { number: { min: 5, max: 50, step: 5, mode: "box", unit_of_measurement: "%" } } },
        ] },
        { type: "expandable", name: "sky", flatten: true, title: t.sky, expanded: !!c.weather || !sunGlassOn(c), schema: [
          { name: "sun_glass", selector: { boolean: {} } },
          { name: "weather", selector: { entity: { domain: "weather" } } },
          ...(c.weather ? [{ name: "rain_drops", selector: { boolean: {} } }] : []),
        ] },
        this._colorSchema("colors", c),
        { type: "expandable", name: "look", flatten: true, title: t.look, schema: [
          { name: "blind_type", selector: { select: { mode: "dropdown", options: BLIND_TYPES.map(v => ({ value: v, label: t["bt_" + v] })) } } },
          ...(SIDEWAYS.includes(blindType(c, {})) ? [{ name: "curtain_open", selector: { select: { mode: "dropdown", options: ["center", "left", "right"].map(v => ({ value: v, label: t["co_" + v] })) } } }] : []),
          { name: "frame_style", selector: { select: { mode: "dropdown", options: [{ value: "realistic", label: t.fs_realistic }, { value: "simple", label: t.fs_simple }] } } },
          { name: "mount", selector: { select: { mode: "dropdown", options: ["inside", "front"].map(v => ({ value: v, label: t["mount_" + v] })) } } },
          { name: "window_ratio", selector: { select: { mode: "dropdown", options: RATIO_CHOICES.map(v => ({ value: v, label: t["wr_" + v] })) } } },
          ...(ratioChoice(c.window_ratio) === "custom" ? [{ name: "window_ratio_text", selector: { text: {} } }] : []),
          { name: "window_panes", selector: { text: {} } },
          { name: "frosted_glass", selector: { number: { min: 0, max: 90, step: 5, mode: "box", unit_of_measurement: "%" } } },
          { name: "vent", selector: { text: {} } },
          ...LOOK_KEYS.map(k => ({ name: k, selector: { boolean: {} } })),
        ] },
      ],
      v => {
        ["title", "all_up", "all_down"].forEach(k => { if (v[k]) c[k] = v[k]; else delete c[k]; });
        LOOK_KEYS.forEach(k => { const def = lookOn({ blind_type: v.blind_type }, {}, k); if (!!v[k] === def) delete c[k]; else c[k] = !!v[k]; }); // store only what differs from the type
        if (v.frame_style === "simple") c.frame_style = "simple"; else delete c.frame_style; // realistic is the default
        if (v.mount === "front") c.mount = "front"; else delete c.mount; // inside the opening is the default
        const wasCustom = ratioChoice(c.window_ratio) === "custom";
        if (v.window_ratio === "custom") c.window_ratio = String(v.window_ratio_text || "").trim() || "custom";
        else if (v.window_ratio && v.window_ratio !== "tall") c.window_ratio = v.window_ratio; else delete c.window_ratio; // tall is the default
        const panes = panesValue(v.window_panes); if (panes === undefined) delete c.window_panes; else c.window_panes = panes;
        if (+v.frosted_glass > 0) c.frosted_glass = Math.min(90, Math.round(+v.frosted_glass)); else delete c.frosted_glass; // 0 = none
        { const vt = String(v.vent == null ? "" : v.vent).trim(); if (!vt) delete c.vent; else c.vent = /^\d+$/.test(vt) ? +vt : vt; }
        if (wasCustom !== (v.window_ratio === "custom")) { this._fire(); this._render(); return; } // show or hide the own-ratio field
        if (v.curtain_open === "left" || v.curtain_open === "right") c.curtain_open = v.curtain_open; else delete c.curtain_open;
        const typeChanged = (c.blind_type || "pleated") !== (v.blind_type || "pleated");
        if (v.blind_type && v.blind_type !== "pleated") c.blind_type = v.blind_type; else delete c.blind_type;
        if (typeChanged) { ["cords", "headrail", "pleats"].forEach(k => delete c[k]); this._fire(); this._render(); return; } // let the type pick cords and pleats
        const hadWeather = !!c.weather;
        if (v.weather) c.weather = v.weather; else delete c.weather;
        if (v.rain_drops === false && c.weather) c.rain_drops = false; else delete c.rain_drops; // on is the default
        if (hadWeather !== !!c.weather) { this._fire(); this._render(); return; }
        const sunChanged = !!v.sun_glass !== sunGlassOn(c);
        if (v.sun_glass) delete c.sun_glass; else c.sun_glass = false; // on is the default, so only "off" is stored
        if (v.tap_to_move === false) c.tap_to_move = false; else delete c.tap_to_move; // on is the default
        if (v.travel_time !== undefined && v.travel_time !== "" && +v.travel_time !== 15) c.travel_time = +v.travel_time; else delete c.travel_time;
        if (v.battery_low !== undefined && v.battery_low !== "" && +v.battery_low !== 20) c.battery_low = +v.battery_low; else delete c.battery_low;
        if (this._saveColors(c, v) || sunChanged) { this._fire(); this._render(); return; }
        // Only store the header switch when it was changed (the default depends on the number of rooms).
        const hdr = c.show_header !== undefined ? !!c.show_header : c.rooms.length > 1;
        if (!!v.show_header !== hdr) c.show_header = !!v.show_header;
        const inv = !!v.invert_top_all;
        if (inv === invertTopDefault(c)) { this._fire(); return; }
        if (inv) delete c.invert_top; else c.invert_top = false; // on is the default, so only "off" is stored
        // Rooms only store invert_top where they differ from the card.
        c.rooms.forEach(r => { if (r.invert_top !== undefined && !!r.invert_top === inv) delete r.invert_top; });
        this._fire(); this._render();
      });
    root.querySelector("[data-general]").appendChild(general);

    const list = root.querySelector("[data-rooms]");
    c.rooms.forEach((r, i) => list.appendChild(this._roomEl(r, i)));
    root.querySelector('[data-act="addRoom"]').addEventListener("click", () => {
      c.rooms.push({ name: `${t.room} ${c.rooms.length + 1}`, bottom: "" });
      this._open.add(c.rooms.length - 1); this._fire(); this._render();
    });
  }

  _roomEl(r, i) {
    const t = this._t, c = this._config;
    const det = document.createElement("details");
    det.open = this._open.has(i);
    det.addEventListener("toggle", () => { det.open ? this._open.add(i) : this._open.delete(i); });
    det.innerHTML = `<summary><ha-icon icon="${esc(r.icon || "mdi:blinds-horizontal")}"></ha-icon><span class="room-name">${esc(r.name || `${t.room} ${i + 1}`)}</span>
      <span class="tools">
        <button data-act="up" title="${esc(t.up)}" ${i === 0 ? "disabled" : ""}><ha-icon icon="mdi:arrow-up"></ha-icon></button>
        <button data-act="down" title="${esc(t.downMove)}" ${i === c.rooms.length - 1 ? "disabled" : ""}><ha-icon icon="mdi:arrow-down"></ha-icon></button>
        <button data-act="del" title="${esc(t.remove)}"><ha-icon icon="mdi:delete-outline"></ha-icon></button></span></summary>
      <div class="body"><div data-form></div><div class="subheading">${esc(t.buttons)}</div><div data-buttons></div>
      <div class="row"><button class="add" data-act="addBtn"><ha-icon icon="mdi:plus"></ha-icon>${esc(t.addButton)}</button>
      ${Array.isArray(r.buttons) ? `<button class="add" data-act="defaults"><ha-icon icon="mdi:restore"></ha-icon>${esc(t.defaults)}</button>` : ""}</div></div>`;

    const tools = (act, fn) => det.querySelector(`[data-act="${act}"]`).addEventListener("click", ev => { ev.preventDefault(); ev.stopPropagation(); fn(); });
    // Moving a room takes its open/closed state in the editor along.
    const swap = j => { [c.rooms[j], c.rooms[i]] = [c.rooms[i], c.rooms[j]]; const oi = this._open.has(i), oj = this._open.has(j);
      this._open.delete(i); this._open.delete(j); if (oi) this._open.add(j); if (oj) this._open.add(i); this._fire(); this._render(); };
    tools("up", () => swap(i - 1));
    tools("down", () => swap(i + 1));
    tools("del", () => { c.rooms.splice(i, 1); this._open = new Set([...this._open].filter(x => x !== i).map(x => x > i ? x - 1 : x)); this._fire(); this._render(); });

    const cover = { entity: { domain: "cover" } };
    const cardType = blindType(c, {}), roomType = blindType(c, r);
    const roomData = () => ({ ...r, blind_type: r.blind_type || "card", curtain_open: r.curtain_open || "card", window_ratio: ratioChoice(r.window_ratio) || "card",
      window_ratio_text: ratioText(r.window_ratio), window_panes: panesText(r.window_panes),
      battery: [].concat(r.battery || []), facing: facingDeg(r.facing) === null ? undefined : facingDeg(r.facing), invert_top: r.invert_top !== undefined ? !!r.invert_top : invertTopDefault(c), ...this._colorData(r, c) });
    const form = this._form(roomData(), [
      { type: "grid", name: "", schema: [{ name: "name", selector: { text: {} } }, { name: "icon", selector: { icon: {} } }] },
      { name: "floor", selector: { text: {} } },
      // The type of this room: the card's type unless chosen here.
      { name: "blind_type", selector: { select: { mode: "dropdown", options: [{ value: "card", label: `${t.bt_card} (${t["bt_" + cardType]})` }, ...BLIND_TYPES.map(v => ({ value: v, label: t["bt_" + v] }))] } } },
      ...(SIDEWAYS.includes(roomType) ? [{ name: "curtain_open", selector: { select: { mode: "dropdown", options: [{ value: "card", label: `${t.bt_card} (${t["co_" + curtainOpen(c, {})]})` }, ...["center", "left", "right"].map(v => ({ value: v, label: t["co_" + v] }))] } } }] : []),
      { name: "window_ratio", selector: { select: { mode: "dropdown", options: [{ value: "card", label: `${t.bt_card} (${t["wr_" + (ratioChoice(c.window_ratio) || "tall")]})` }, ...RATIO_CHOICES.map(v => ({ value: v, label: t["wr_" + v] }))] } } },
      ...(ratioChoice(r.window_ratio) === "custom" ? [{ name: "window_ratio_text", selector: { text: {} } }] : []),
      ...(r.left_bottom || r.right_bottom || r.left_top || r.right_top ? [] : [{ name: "window_panes", selector: { text: {} } }]),
      { name: "bottom", selector: cover },
      // Also shown when a tilt entity is set on a type that doesn't tilt, so it can be removed.
      ...(TILTING.includes(roomType) || r.tilt ? [{ name: "tilt", selector: cover }] : []),
      { name: "top", selector: cover },
      ...(hasTopRail(r) ? [{ name: "invert_top", selector: { boolean: {} } }] : []),
      { type: "expandable", name: "individual", flatten: true, title: t.individual, expanded: !!(r.left_bottom || r.right_bottom), schema: [
        { type: "grid", name: "", schema: [{ name: "left_bottom", selector: cover }, { name: "right_bottom", selector: cover }] },
        { type: "grid", name: "", schema: [{ name: "left_top", selector: cover }, { name: "right_top", selector: cover }] },
      ] },
      { name: "battery", selector: { entity: { domain: ["sensor", "binary_sensor"], multiple: true } } },
      { name: "facing", selector: { number: { min: 0, max: 359, step: 1, mode: "box", unit_of_measurement: "°" } } },
      // A door only matters for a bottom rail going down.
      ...(hasBottom(r) ? [{ name: "door", selector: { entity: { domain: "binary_sensor" } } }] : []),
      ...(r.door && hasBottom(r) ? [{ name: "door_side", selector: { select: { mode: "dropdown", options: [
        { value: "both", label: t.side_both }, { value: "left", label: t.side_left }, { value: "right", label: t.side_right }] } } }] : []),
      this._colorSchema("room_colors", r),
    ], v => {
      const keep = r.buttons, keepDoor = r.door, shape = () => `${hasBottom(r)}|${hasTopRail(r)}|${blindType(c, r)}|${!!r.tilt}|${ratioChoice(r.window_ratio) === "custom"}|${!!(r.left_bottom || r.right_bottom || r.left_top || r.right_top)}`, keepShape = shape(), colors = {};
      STYLE_KEYS.forEach(k => { if (r[k] !== undefined) colors[k] = r[k]; });
      const wasOn = this._colorData(r, c).custom_colors;
      Object.keys(r).forEach(k => delete r[k]);
      Object.assign(r, colors);
      Object.entries(v).forEach(([k, val]) => { if (k !== "invert_top" && k !== "custom_colors" && !STYLE_KEYS.includes(k) && val !== "" && val !== undefined && val !== null && !(val === "card" && ["blind_type", "curtain_open", "window_ratio"].includes(k))) r[k] = val; });
      delete r.window_ratio_text;
      if (Array.isArray(r.battery)) { if (!r.battery.length) delete r.battery; else if (r.battery.length === 1) r.battery = r.battery[0]; }
      if (r.facing !== undefined && !Number.isFinite(+r.facing)) delete r.facing; else if (r.facing !== undefined) r.facing = +r.facing;
      if (v.window_ratio === "custom") r.window_ratio = String(v.window_ratio_text || "").trim() || "custom";
      if (r.window_panes !== undefined) { const pv = panesValue(r.window_panes); if (pv === undefined) delete r.window_panes; else r.window_panes = pv; }
      this._saveColors(r, v, c);
      if (!!v.invert_top !== invertTopDefault(c)) r.invert_top = !!v.invert_top; // only where the room differs from the card
      if (keep !== undefined) r.buttons = keep;
      if (!r.door) delete r.door_side; // "Door is behind" only means something with a door
      if (!!v.custom_colors !== wasOn || !!r.door !== !!keepDoor || shape() !== keepShape) { this._fire(); this._render(); return; }
      form.data = roomData();
      det.querySelector(".room-name").textContent = r.name || `${t.room} ${i + 1}`;
      this._fire();
    });
    det.querySelector("[data-form]").appendChild(form);

    const bl = det.querySelector("[data-buttons]");
    if (!Array.isArray(r.buttons)) bl.innerHTML = `<div class="hint">${esc(t.standardButtons)}</div>`;
    else if (!r.buttons.length) bl.innerHTML = `<div class="hint">${esc(t.noButtons)}</div>`;
    else r.buttons.forEach((b, j) => bl.appendChild(this._buttonEl(r, b, j)));
    tools("addBtn", () => {
      // Copy the standard buttons, with their names in the card's language ("@up" -> "Up").
      if (!Array.isArray(r.buttons)) r.buttons = this._standardButtons(r).map(b => ({ ...b, name: this._cardT[b.name.slice(1)] || b.name, ...(b.position ? { position: { ...b.position } } : {}) }));
      r.buttons.push({ name: "", icon: "mdi:blinds", script: "" });
      this._fire(); this._render();
    });
    if (Array.isArray(r.buttons)) tools("defaults", () => { delete r.buttons; this._fire(); this._render(); });
    return det;
  }

  // The buttons a room has when it sets none, the way the card picks them.
  _standardButtons(r) {
    const c = this._config, main = r.bottom || r.left_bottom;
    const tiltOnly = TILTING.includes(blindType(c, r)) && (main ? noPosition(this._hass, main) : !hasTopRail(r) && !!r.tilt);
    return tiltOnly ? TILT_BUTTONS : defaultButtons(c, r);
  }

  _buttonEl(r, b, j) {
    const t = this._t, tiltName = this._cardT.tilt;
    const dom = b.entity ? b.entity.split(".")[0] : "";
    const type = b.action === "stop" ? "stop" : b.tilt !== undefined ? "tilt" : b.position ? "position" : dom === "scene" ? "scene" : dom && dom !== "script" ? "entity" : "script";
    const box = document.createElement("div");
    box.className = "button-box";
    box.innerHTML = `<div class="button-tools"><button data-button-act="up" ${j === 0 ? "disabled" : ""}><ha-icon icon="mdi:arrow-up"></ha-icon></button>
      <button data-button-act="down" ${j === r.buttons.length - 1 ? "disabled" : ""}><ha-icon icon="mdi:arrow-down"></ha-icon></button>
      <button data-button-act="del"><ha-icon icon="mdi:close"></ha-icon></button></div>`;
    /** @type {any[]} ha-form schema */
    const schema = [
      { type: "grid", name: "", schema: [{ name: "name", selector: { text: {} } }, { name: "icon", selector: { icon: {} } }] },
      { name: "btype", selector: { select: { mode: "dropdown", options: [
        { value: "script", label: t.t_script }, { value: "scene", label: t.t_scene },
        { value: "entity", label: t.t_entity }, { value: "position", label: t.t_position }, { value: "stop", label: t.t_stop },
        ...(type === "tilt" || TILTING.includes(blindType(this._config, r)) ? [{ value: "tilt", label: tiltName }] : [])] } } },
    ];
    if (type === "tilt") schema.push({ name: "tilt_pos", label: tiltName, selector: { number: { min: 0, max: 100, mode: "box", unit_of_measurement: "%" } } });
    if (type === "script") schema.push({ name: "script", selector: { entity: { domain: "script" } } });
    if (type === "scene") schema.push({ name: "scene", selector: { entity: { domain: "scene" } } });
    if (type === "entity") schema.push({ name: "entity", selector: { entity: { domain: ["automation", "button", "input_button"] } } });
    if (type === "position") schema.push({ type: "grid", name: "", schema: [
      { name: "pos_top", selector: { number: { min: 0, max: 100, mode: "box", unit_of_measurement: "%" } } },
      { name: "pos_bottom", selector: { number: { min: 0, max: 100, mode: "box", unit_of_measurement: "%" } } }] });
    if (type === "script" || type === "scene" || type === "entity") schema.push({ name: "door_check", selector: { boolean: {} } });
    // A script can also be given as `entity: script.x`; the editor shows it in the script field.
    const data = { name: b.name, icon: b.icon, btype: type, script: b.script || (dom === "script" ? b.entity : undefined),
      scene: type === "scene" ? b.entity : undefined, entity: type === "entity" ? b.entity : undefined,
      tilt_pos: b.tilt, pos_top: b.position && b.position.top, pos_bottom: b.position && b.position.bottom, door_check: !!b.door_check };
    const f = this._form(data, schema, v => {
      const nb = { name: v.name || "", icon: v.icon || "mdi:blinds" };
      if (v.btype === "stop") nb.action = "stop";
      else if (v.btype === "tilt") nb.tilt = v.tilt_pos === undefined || v.tilt_pos === "" ? 100 : +v.tilt_pos;
      else if (v.btype === "position") nb.position = { ...(v.pos_top !== undefined && v.pos_top !== "" ? { top: +v.pos_top } : {}), ...(v.pos_bottom !== undefined && v.pos_bottom !== "" ? { bottom: +v.pos_bottom } : {}) };
      else if (v.btype === "scene") { nb.entity = v.scene || ""; if (v.door_check) nb.door_check = true; }
      else if (v.btype === "entity") { nb.entity = v.entity || ""; if (v.door_check) nb.door_check = true; }
      else { nb.script = v.script || ""; if (v.door_check) nb.door_check = true; }
      // The editor has no field for `data` (script variables, automation data): keep it as it was.
      if (b.data !== undefined && (v.btype === "script" || v.btype === "entity")) nb.data = b.data;
      // Nor for `door_check` on these buttons.
      if (b.door_check !== undefined && v.btype === type && ["stop", "tilt", "position"].includes(type)) nb.door_check = b.door_check;
      r.buttons[j] = nb;
      this._fire();
      if (v.btype !== type) this._render();
    });
    box.appendChild(f);
    const act = (k, fn) => box.querySelector(`[data-button-act="${k}"]`).addEventListener("click", ev => { ev.preventDefault(); fn(); this._fire(); this._render(); });
    act("up", () => { [r.buttons[j - 1], r.buttons[j]] = [r.buttons[j], r.buttons[j - 1]]; });
    act("down", () => { [r.buttons[j + 1], r.buttons[j]] = [r.buttons[j], r.buttons[j + 1]]; });
    act("del", () => { r.buttons.splice(j, 1); });
    return box;
  }
}

WindowCoverCardEditor.css = `
:host{display:block}
.section{margin-bottom:18px}
.heading{font-weight:500;font-size:15px;margin:4px 0 8px;color:var(--primary-text-color)}
.subheading{font-weight:500;font-size:14px;margin:14px 0 6px;color:var(--primary-text-color)}
details{border:1px solid var(--divider-color,rgba(0,0,0,.12));border-radius:10px;margin-bottom:8px;background:var(--card-background-color)}
summary{display:flex;align-items:center;gap:10px;padding:10px 12px;cursor:pointer;list-style:none;--mdc-icon-size:20px;color:var(--primary-text-color)}
summary::-webkit-details-marker{display:none}
.room-name{flex:1;font-weight:500}
.tools,.button-tools{display:flex;gap:2px}
.tools button,.button-tools button{border:none;background:none;cursor:pointer;color:var(--secondary-text-color);padding:4px;border-radius:50%;--mdc-icon-size:18px}
.tools button:hover,.button-tools button:hover{background:color-mix(in srgb,var(--primary-text-color) 8%,transparent)}
button[disabled]{opacity:.3;cursor:default}
.body{padding:4px 12px 12px}
.button-box{border:1px dashed var(--divider-color,rgba(0,0,0,.2));border-radius:8px;padding:6px 10px 10px;margin-bottom:8px}
.button-tools{justify-content:flex-end}
.row{display:flex;gap:8px;flex-wrap:wrap}
.add{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--divider-color,rgba(0,0,0,.2));background:none;color:var(--primary-color);border-radius:18px;padding:6px 12px;cursor:pointer;font:inherit;font-size:13px;--mdc-icon-size:18px}
.add:hover{background:color-mix(in srgb,var(--primary-color) 8%,transparent)}
.hint{font-size:13px;color:var(--secondary-text-color);margin:2px 0 8px}
`;

// Window Cover Card Pro. Since 2.0.4 only under this name: the old custom:tdbu-blind-card-plus is gone.
const define = (name, cls) => { if (!customElements.get(name)) customElements.define(name, cls); };
define("window-cover-card-pro", WindowCoverCard);
define("window-cover-card-pro-editor", WindowCoverCardEditor);

window.customCards = window.customCards || [];
if (!window.customCards.some(c => c.type === "window-cover-card-pro")) {
  window.customCards.push({
    type: "window-cover-card-pro", name: "Window Cover Card Pro", preview: true,
    description: "Blinds, shutters and curtains you drag in a picture of the window: top-down/bottom-up (TDBU), pleated, roller, venetian, vertical, curtains, skylights and awnings.",
    documentationURL: "https://github.com/sebastiaan001/window-cover-card-pro",
  });
}
console.info(`%c WINDOW-COVER-CARD-PRO %c ${CARD_VERSION} `, "color:#fff;background:#8a6a45;font-weight:700", "color:#8a6a45;background:#fff");
