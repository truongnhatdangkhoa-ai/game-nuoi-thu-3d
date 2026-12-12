// Pictures bundled into the game (pre-rendered from the same 3D models).
// Regenerate pet and action pictures with tools/render-icons.mjs.
import pet_spirit from '../assets/pets/spirit.png';
import pet_fire from '../assets/pets/fire.png';
import pet_leaf from '../assets/pets/leaf.png';
import pet_dragon from '../assets/pets/dragon.png';
import pet_panda from '../assets/pets/panda.png';
import pet_sky from '../assets/pets/sky.png';
import pet_bunny from '../assets/pets/bunny.png';
import pet_gold from '../assets/pets/gold.png';
import pet_hamster from '../assets/pets/hamster.png';
import mdl_hamster from '../assets/models/hamster.glb';
import tex_hamster from '../assets/models/hamster.jpg';
import mdl_bunny from '../assets/models/bunny.glb';
import tex_bunny from '../assets/models/bunny.jpg';
import mdl_tree from '../assets/models/tree.glb';
import tex_tree from '../assets/models/tree.jpg';
import mdl_mushroom from '../assets/models/mushroom.glb';
import tex_mushroom from '../assets/models/mushroom.jpg';
import { PET_MODELS, PROP_MODELS } from './models.js';
import ic_bath from '../assets/icons/bath.png';
import ic_battle from '../assets/icons/battle.png';
import ic_berry from '../assets/icons/berry.png';
import ic_breed from '../assets/icons/breed.png';
import ic_cake from '../assets/icons/cake.png';
import ic_carrot from '../assets/icons/carrot.png';
import ic_coins from '../assets/icons/coins.png';
import ic_egg from '../assets/icons/egg.png';
import ic_evolve from '../assets/icons/evolve.png';
import ic_feed from '../assets/icons/feed.png';
import ic_gems from '../assets/icons/gems.png';
import ic_gift from '../assets/icons/gift.png';
import ic_kibble from '../assets/icons/kibble.png';
import ic_play from '../assets/icons/play.png';
import ic_plot from '../assets/icons/plot.png';
import ic_potion from '../assets/icons/potion.png';
import ic_pumpkin from '../assets/icons/pumpkin.png';
import ic_sleep from '../assets/icons/sleep.png';
import ic_soap from '../assets/icons/soap.png';
import ic_train from '../assets/icons/train.png';
import ic_fish from '../assets/icons/fish.png';
import ic_goldfish from '../assets/icons/goldfish.png';
import farm from '../assets/farm.jpg';
export const IMG = {
  pets: { spirit: pet_spirit, fire: pet_fire, leaf: pet_leaf, dragon: pet_dragon, panda: pet_panda, sky: pet_sky, bunny: pet_bunny, gold: pet_gold, hamster: pet_hamster },
  icons: { bath: ic_bath, battle: ic_battle, berry: ic_berry, breed: ic_breed, cake: ic_cake, carrot: ic_carrot, coins: ic_coins, egg: ic_egg, evolve: ic_evolve, feed: ic_feed, gems: ic_gems, gift: ic_gift, kibble: ic_kibble, play: ic_play, plot: ic_plot, potion: ic_potion, pumpkin: ic_pumpkin, sleep: ic_sleep, soap: ic_soap, train: ic_train, fish: ic_fish, goldfish: ic_goldfish },
  farm,
};

// The page may not fetch() even its own data: URLs, so models come as bytes and textures as images.
PET_MODELS.hamster.data = mdl_hamster;
PET_MODELS.hamster.texture = tex_hamster;
PET_MODELS.bunny.data = mdl_bunny;
PET_MODELS.bunny.texture = tex_bunny;
PROP_MODELS.tree.data = mdl_tree;
PROP_MODELS.tree.texture = tex_tree;
PROP_MODELS.mushroom.data = mdl_mushroom;
PROP_MODELS.mushroom.texture = tex_mushroom;
