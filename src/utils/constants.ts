/** The locale for the Internationalization API. */
export const locale = 'nl-BE';

/** The timestamp styles supported by Discord */
export type TimestampStylesString = 't' | 'T' | 'd' | 'D' | 'f' | 'F' | 'R';

const Moons = [
  // Earth
  'Moon',

  // Mars
  'Phobos',
  'Deimos',

  // Jupiter
  'Ganymede',
  'Callisto',
  'Io',
  'Europa',
  'Amalthea',
  'Himalia',
  'Thebe',
  'Elara',
  'Pasiphae',
  'Carme',
  'Metis',
  'Sinope',
  'Lysithea',
  'Ananke',
  'Leda',
  'Adrastea',

  // Saturn
  'Titan',
  'Rhea',
  'Iapetus',
  'Dione',
  'Tethys',
  'Enceladus',
  'Mimas',
  'Hyperion',
  'Phoebe',
  'Janus',
  'Epimetheus',
  'Prometheus',
  'Pandora',
  'Siarnaq',
  'Helene',
  'Albiorix',
  'Atlas',
  'Pan',
  'Telesto',
  'Paaliaq',
  'Calypso',
  'Ymir',
  'Kiviuq',
  'Tarvos',
  'Ijiraq',
  'Erriapus',

  // Uranus
  'Titania',
  'Oberon',
  'Umbriel',
  'Ariel',
  'Miranda',
  'Sycorax',
  'Puck',
  'Portia',
  'Caliban',
  'Juliet',
  'Belinda',
  'Cressida',
  'Rosalind',
  'Desdemona',
  'Bianca',
  'Ophelia',
  'Cordelia',
  'Setebos',
  'Prospero',
  'Perdita',
  'Stephano',
  'Mab',
  'Cupid',
  'Francisco',
  'Ferdinand',
  'Margaret',
  'Trinculo',

  // Neptune
  'Triton',
  'Proteus',
  'Nereid',
  'Larissa',
  'Galatea',
  'Despina',
  'Thalassa',
  'Halimede',
  'Neso',
  'Naiad',
  'Sao',
  'Laomedeia',
  'Psamathe',
  'Hippocamp'
];

const random = () => {
  const date = new Date();
  return date.getFullYear() * date.getDate() * (date.getMonth() + 1) % Moons.length;
};

/** Randomly select a moon every day. */
export const todaysMoon = Moons[random()];