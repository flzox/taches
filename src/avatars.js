// Dessins Fluent Emoji (https://github.com/microsoft/fluentui-emoji), licence MIT, © Microsoft Corporation : public/avatar-*.svg
const AVATARS = {
  fox: 'Renard', panda: 'Panda', cat: 'Chat', dog: 'Chien', bear: 'Ours', koala: 'Koala', rabbit: 'Lapin',
  lion: 'Lion', tiger: 'Tigre', raccoon: 'Raton laveur', wolf: 'Loup', monkey: 'Singe', mouse: 'Souris', hedgehog: 'Hérisson',
  owl: 'Hibou', penguin: 'Pingouin', chick: 'Poussin', frog: 'Grenouille', octopus: 'Pieuvre', unicorn: 'Licorne',
};
export default AVATARS;
export const avatarUrl = (id) => `./avatar-${id}.svg`;
// Vide : la personne garde son initiale.
export const avatarOf = (settings, slot) => (AVATARS[settings.avatars?.[slot]] ? settings.avatars[slot] : '');
