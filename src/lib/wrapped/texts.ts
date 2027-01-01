// Textes du wrapped, en français et en anglais : formulaire, messages et mots
// dessinés sur les images. Le titre et l'introduction de la page sont dans
// src/content/pages/wrapped.md et wrapped-en.md.

import type { Screen } from './data';

export type Lang = 'fr' | 'en';

const plural = (count: number, one: string, many = `${one}s`) => (count > 1 ? many : one);

const fr = {
  // Formulaire
  noScript: 'Cette page a besoin de JavaScript pour dessiner les images.',
  year: 'Année',
  films: 'Pellicules',
  filmsHint: 'Commence par la marque, elle sert à regrouper les émulsions.',
  film: 'Pellicule',
  cameras: 'Appareils',
  camerasHint: (max: number) => `Avec le nombre de pellicules passées dans chacun. L'image montre les ${max} premiers.`,
  camera: 'Appareil',
  count: 'Nombre de pellicules',
  removeRow: 'Retirer la ligne',
  total: 'Total de pellicules',
  ongoing: 'Dont en cours',
  totalHint: 'Laisse le total vide si toutes tes pellicules sont dans la liste.',
  clear: 'Tout effacer',
  confirmClear: 'Tout effacer ?',
  privacy: "Ta liste reste dans ce navigateur, rien n'est envoyé.",
  totalTooSmall: (listed: number) => `Ton total est plus petit que ta liste, qui compte ${listed} pellicules.`,
  ongoingTooBig: 'Tu as plus de pellicules en cours que de pellicules au total.',

  // Images
  images: 'Images',
  format: 'Format',
  color: 'Couleur',
  resetColor: "Couleur d'origine",
  changeLayout: 'Changer la disposition',
  layoutPosition: (current: number, count: number) => `Changer la disposition (${current} sur ${count})`,
  download: 'Télécharger',
  downloadImage: (name: string) => `Télécharger l'image « ${name} »`,
  downloadAll: (count: number) => (count > 1 ? `Télécharger les ${count} images` : "Télécharger l'image"),
  downloadImages: 'Télécharger les images',
  noTop: "Il n'y a pas d'image « Les plus utilisées » tant qu'aucune pellicule n'est comptée au moins 2 fois.",
  example: 'Ces images sont un exemple, elles changent dès que tu remplis une ligne.',
  drawError: 'Les images ne se dessinent pas dans ce navigateur. Essaie avec Safari, Chrome ou Firefox à jour.',

  // Mots dessinés sur les images
  onFilm: 'en argentique',
  rolls: (count: number) => plural(count, 'pellicule'),
  stillOngoing: (count: number) => `dont ${count} en cours`,
  topFilms: 'Les plus utilisées',
  topCameras: 'Appareils les plus utilisés',
  emulsions: (count: number) => plural(count, 'émulsion'),
  /** Sépare un titre de sa liste, dans les descriptions. */
  colon: ' : ',

  // Noms des fichiers téléchargés
  formatNames: { story: 'story', publication: 'publication' },
  fileNames: {
    couverture: 'couverture',
    pellicules: 'pellicules',
    'les-plus-utilisees': 'les-plus-utilisees',
    appareils: 'appareils',
    emulsions: 'emulsions',
  } satisfies Record<Screen['id'], string> as Record<Screen['id'], string>,
};

export type Texts = typeof fr;

const en: Texts = {
  noScript: 'This page needs JavaScript to draw the images.',
  year: 'Year',
  films: 'Film',
  filmsHint: "Start with the brand: that's how your film stocks are grouped.",
  film: 'Film',
  cameras: 'Cameras',
  camerasHint: (max) => `With the number of rolls you put through each one. The image shows the top ${max}.`,
  camera: 'Camera',
  count: 'Number of rolls',
  removeRow: 'Remove this line',
  total: 'Total rolls',
  ongoing: 'Still in a camera',
  totalHint: 'Leave the total empty if all your rolls are in the list.',
  clear: 'Clear everything',
  confirmClear: 'Clear everything?',
  privacy: 'Your list stays in this browser. Nothing is sent.',
  totalTooSmall: (listed) => `Your total is lower than your list, which adds up to ${listed} rolls.`,
  ongoingTooBig: 'You have more rolls still in a camera than rolls in total.',

  images: 'Images',
  format: 'Format',
  color: 'Color',
  resetColor: 'Original color',
  changeLayout: 'Change the layout',
  layoutPosition: (current, count) => `Change the layout (${current} of ${count})`,
  download: 'Download',
  downloadImage: (name) => `Download the image “${name}”`,
  downloadAll: (count) => (count > 1 ? `Download all ${count} images` : 'Download the image'),
  downloadImages: 'Download the images',
  noTop: 'There is no “Most used film” image until you have shot at least 2 rolls of the same film.',
  example: 'These images are an example. They change as soon as you fill in a line.',
  drawError: "The images can't be drawn in this browser. Try an up-to-date Safari, Chrome or Firefox.",

  onFilm: 'on film',
  rolls: (count) => plural(count, 'roll'),
  stillOngoing: (count) => `${count} still in camera`,
  topFilms: 'Most used film',
  topCameras: 'Most used cameras',
  emulsions: (count) => plural(count, 'film stock'),
  colon: ': ',

  formatNames: { story: 'story', publication: 'post' },
  fileNames: {
    couverture: 'cover',
    pellicules: 'rolls',
    'les-plus-utilisees': 'most-used-film',
    appareils: 'cameras',
    emulsions: 'film-stocks',
  },
};

export const TEXTS: Record<Lang, Texts> = { fr, en };
