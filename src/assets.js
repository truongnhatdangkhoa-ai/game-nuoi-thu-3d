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
import mdl_hamster from '../assets/models/hamster-anim.glb';
import tex_hamster from '../assets/models/hamster-anim.jpg';
import nrm_hamster from '../assets/models/hamster-anim-n.jpg';
import pet_corgi from '../assets/pets/corgi.png';
import mdl_corgi from '../assets/models/corgi-anim.glb';
import tex_corgi from '../assets/models/corgi-anim.jpg';
import nrm_corgi from '../assets/models/corgi-anim-n.jpg';
import mdl_bunny from '../assets/models/bunny.glb';
import tex_bunny from '../assets/models/bunny.jpg';
import pet_pinkcat from '../assets/pets/pinkcat.png';
import pet_blackcat from '../assets/pets/blackcat.png';
import pet_fox from '../assets/pets/fox.png';
import mdl_pinkcat from '../assets/models/pinkcat.glb';
import tex_pinkcat from '../assets/models/pinkcat.jpg';
import mdl_blackcat from '../assets/models/blackcat.glb';
import tex_blackcat from '../assets/models/blackcat.jpg';
import mdl_fox from '../assets/models/fox.glb';
import tex_fox from '../assets/models/fox.jpg';
import mdl_fire from '../assets/models/fire.glb';
import tex_fire from '../assets/models/fire.jpg';
import mdl_spirit from '../assets/models/spirit.glb';
import tex_spirit from '../assets/models/spirit.jpg';
import mdl_girl from '../assets/models/girl-anim.glb';
import tex_girl from '../assets/models/girl-anim.jpg';
import nrm_girl from '../assets/models/girl-anim-n.jpg';
import mdl_boy from '../assets/models/boy-anim.glb';
import tex_boy from '../assets/models/boy-anim.jpg';
import nrm_boy from '../assets/models/boy-anim-n.jpg';
import mdl_horse from '../assets/models/rocking-horse.glb';
import tex_horse from '../assets/models/rocking-horse.jpg';
import mdl_car from '../assets/models/car.glb';
import tex_car from '../assets/models/car.jpg';
import mdl_boat from '../assets/models/boat.glb';
import tex_boat from '../assets/models/boat.jpg';
import mdl_jet from '../assets/models/jet.glb';
import tex_jet from '../assets/models/jet.jpg';
import mdl_plane from '../assets/models/plane.glb';
import tex_plane from '../assets/models/plane.jpg';
import mdl_heli from '../assets/models/heli.glb';
import tex_heli from '../assets/models/heli.jpg';
import mdl_train from '../assets/models/train.glb';
import tex_train from '../assets/models/train.jpg';
import { PET_MODELS, PLAYER_MODELS, SCENE_MODELS } from './models.js';
import { PROP_FILES } from './props.js';
import { FLYER_FILES } from './butterflies.js';
import { FISH_FILES } from './fish3d.js';
import fish_gold1 from '../assets/fish/gold1.glb';
import ftex_gold1 from '../assets/fish/gold1.jpg';
import fish_gold2 from '../assets/fish/gold2.glb';
import ftex_gold2 from '../assets/fish/gold2.jpg';
import fish_fantail1 from '../assets/fish/fantail1.glb';
import ftex_fantail1 from '../assets/fish/fantail1.jpg';
import fish_fantail2 from '../assets/fish/fantail2.glb';
import ftex_fantail2 from '../assets/fish/fantail2.jpg';
import fish_celestial from '../assets/fish/celestial.glb';
import ftex_celestial from '../assets/fish/celestial.jpg';
import fish_tuna from '../assets/fish/tuna.glb';
import ftex_tuna from '../assets/fish/tuna.jpg';
import bf1 from '../assets/flyers/bf1.glb';
import bft1 from '../assets/flyers/bf1.jpg';
import bf2 from '../assets/flyers/bf2.glb';
import bft2 from '../assets/flyers/bf2.jpg';
import bf3 from '../assets/flyers/bf3.glb';
import bft3 from '../assets/flyers/bf3.jpg';
import bf4 from '../assets/flyers/bf4.glb';
import bft4 from '../assets/flyers/bf4.jpg';
import bf5 from '../assets/flyers/bf5.glb';
import bft5 from '../assets/flyers/bf5.jpg';
import prop_maple from '../assets/props/maple.glb';
import ptex_maple from '../assets/props/maple.jpg';
import prop_oak1 from '../assets/props/oak1.glb';
import ptex_oak1 from '../assets/props/oak1.jpg';
import prop_oak2 from '../assets/props/oak2.glb';
import ptex_oak2 from '../assets/props/oak2.jpg';
import prop_cherry from '../assets/props/cherry.glb';
import ptex_cherry from '../assets/props/cherry.jpg';
import prop_hydrangea from '../assets/props/hydrangea.glb';
import ptex_hydrangea from '../assets/props/hydrangea.jpg';
import prop_popcorn from '../assets/props/popcorn.glb';
import ptex_popcorn from '../assets/props/popcorn.jpg';
import prop_fence from '../assets/props/fence.glb';
import ptex_fence from '../assets/props/fence.jpg';
import prop_grass from '../assets/props/grass.glb';
import ptex_grass from '../assets/props/grass.jpg';
import prop_flowerbush from '../assets/props/flowerbush.glb';
import ptex_flowerbush from '../assets/props/flowerbush.jpg';
import prop_bridge1 from '../assets/props/bridge1.glb';
import ptex_bridge1 from '../assets/props/bridge1.jpg';
import prop_bench0 from '../assets/props/bench0.glb';
import ptex_bench0 from '../assets/props/bench0.jpg';
import prop_bench1 from '../assets/props/bench1.glb';
import ptex_bench1 from '../assets/props/bench1.jpg';
import prop_fountain from '../assets/props/fountain.glb';
import ptex_fountain from '../assets/props/fountain.jpg';
import prop_rock from '../assets/props/rock.glb';
import ptex_rock from '../assets/props/rock.jpg';
import prop_ticket from '../assets/props/ticket.glb';
import ptex_ticket from '../assets/props/ticket.jpg';
import prop_icecream from '../assets/props/icecream.glb';
import ptex_icecream from '../assets/props/icecream.jpg';
import prop_cotton from '../assets/props/cotton.glb';
import ptex_cotton from '../assets/props/cotton.jpg';
import prop_umbrella from '../assets/props/umbrella.glb';
import ptex_umbrella from '../assets/props/umbrella.jpg';
import prop_plamp from '../assets/props/plamp.glb';
import ptex_plamp from '../assets/props/plamp.jpg';
import prop_palm from '../assets/props/palm.glb';
import ptex_palm from '../assets/props/palm.jpg';
import prop_cupcake from '../assets/props/cupcake.glb';
import ptex_cupcake from '../assets/props/cupcake.jpg';
import prop_lounger from '../assets/props/lounger.glb';
import ptex_lounger from '../assets/props/lounger.jpg';
import prop_carousel from '../assets/props/carousel.glb';
import ptex_carousel from '../assets/props/carousel.jpg';
import prop_train from '../assets/props/train.glb';
import ptex_train from '../assets/props/train.jpg';
import prop_teacup from '../assets/props/teacup.glb';
import ptex_teacup from '../assets/props/teacup.jpg';
import prop_bumper from '../assets/props/bumper.glb';
import ptex_bumper from '../assets/props/bumper.jpg';
import ic_bath from '../assets/icons/bath.png';
import ic_apple from '../assets/icons/apple.png';
import ic_orange from '../assets/icons/orange.png';
import ic_peach from '../assets/icons/peach.png';
import ic_mango from '../assets/icons/mango.png';
import ic_pear from '../assets/icons/pear.png';
import ic_banana from '../assets/icons/banana.png';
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
import ic_radish from '../assets/icons/radish.png';
import ic_cabbage from '../assets/icons/cabbage.png';
import ic_tomato from '../assets/icons/tomato.png';
import ic_corn from '../assets/icons/corn.png';
import ic_watermelon from '../assets/icons/watermelon.png';
export const IMG = {
  pets: { spirit: pet_spirit, fire: pet_fire, leaf: pet_leaf, dragon: pet_dragon, panda: pet_panda, sky: pet_sky, bunny: pet_bunny, gold: pet_gold, hamster: pet_hamster, corgi: pet_corgi, pinkcat: pet_pinkcat, blackcat: pet_blackcat, fox: pet_fox },
  icons: { bath: ic_bath, battle: ic_battle, berry: ic_berry, breed: ic_breed, cake: ic_cake, carrot: ic_carrot, coins: ic_coins, egg: ic_egg, evolve: ic_evolve, feed: ic_feed, gems: ic_gems, gift: ic_gift, kibble: ic_kibble, play: ic_play, plot: ic_plot, potion: ic_potion, pumpkin: ic_pumpkin, sleep: ic_sleep, soap: ic_soap, train: ic_train, fish: ic_fish, goldfish: ic_goldfish, apple: ic_apple, orange: ic_orange, peach: ic_peach, mango: ic_mango, pear: ic_pear, banana: ic_banana, radish: ic_radish, cabbage: ic_cabbage, tomato: ic_tomato, corn: ic_corn, watermelon: ic_watermelon },
};

// The page may not fetch() even its own data: URLs, so models come as bytes and textures as images.
Object.assign(PET_MODELS.hamster, { data: mdl_hamster, texture: tex_hamster, normal: nrm_hamster });
Object.assign(PET_MODELS.corgi, { data: mdl_corgi, texture: tex_corgi, normal: nrm_corgi });
PET_MODELS.bunny.data = mdl_bunny;
PET_MODELS.bunny.texture = tex_bunny;
Object.assign(PET_MODELS.pinkcat, { data: mdl_pinkcat, texture: tex_pinkcat });
Object.assign(PET_MODELS.blackcat, { data: mdl_blackcat, texture: tex_blackcat });
Object.assign(PET_MODELS.fox, { data: mdl_fox, texture: tex_fox });
Object.assign(PET_MODELS.fire, { data: mdl_fire, texture: tex_fire });
Object.assign(PET_MODELS.spirit, { data: mdl_spirit, texture: tex_spirit });
Object.assign(PLAYER_MODELS.girl, { data: mdl_girl, texture: tex_girl, normal: nrm_girl });
Object.assign(PLAYER_MODELS.boy, { data: mdl_boy, texture: tex_boy, normal: nrm_boy });
Object.assign(SCENE_MODELS.horse, { data: mdl_horse, texture: tex_horse });
Object.assign(SCENE_MODELS.car, { data: mdl_car, texture: tex_car });
Object.assign(SCENE_MODELS.boat, { data: mdl_boat, texture: tex_boat });
Object.assign(SCENE_MODELS.jet, { data: mdl_jet, texture: tex_jet });
Object.assign(SCENE_MODELS.plane, { data: mdl_plane, texture: tex_plane });
Object.assign(SCENE_MODELS.heli, { data: mdl_heli, texture: tex_heli });
Object.assign(SCENE_MODELS.train, { data: mdl_train, texture: tex_train });

// scenery models (island.js says where they stand)
Object.assign(PROP_FILES, {
  maple: { data: prop_maple, tex: ptex_maple },
  oak1: { data: prop_oak1, tex: ptex_oak1 },
  oak2: { data: prop_oak2, tex: ptex_oak2 },
  cherry: { data: prop_cherry, tex: ptex_cherry },
  hydrangea: { data: prop_hydrangea, tex: ptex_hydrangea },
  popcorn: { data: prop_popcorn, tex: ptex_popcorn },
  fence: { data: prop_fence, tex: ptex_fence },
  grass: { data: prop_grass, tex: ptex_grass },
  flowerbush: { data: prop_flowerbush, tex: ptex_flowerbush },
  bridge1: { data: prop_bridge1, tex: ptex_bridge1 },
  bench0: { data: prop_bench0, tex: ptex_bench0 },
  bench1: { data: prop_bench1, tex: ptex_bench1 },
  fountain: { data: prop_fountain, tex: ptex_fountain },
  rock: { data: prop_rock, tex: ptex_rock },
  ticket: { data: prop_ticket, tex: ptex_ticket },
  icecream: { data: prop_icecream, tex: ptex_icecream },
  cotton: { data: prop_cotton, tex: ptex_cotton },
  umbrella: { data: prop_umbrella, tex: ptex_umbrella },
  plamp: { data: prop_plamp, tex: ptex_plamp },
  palm: { data: prop_palm, tex: ptex_palm },
  cupcake: { data: prop_cupcake, tex: ptex_cupcake },
  lounger: { data: prop_lounger, tex: ptex_lounger },
  carousel: { data: prop_carousel, tex: ptex_carousel },
  train: { data: prop_train, tex: ptex_train },
  teacup: { data: prop_teacup, tex: ptex_teacup },
  bumper: { data: prop_bumper, tex: ptex_bumper },
});

// butterflies
Object.assign(FLYER_FILES, {
  bf1: { data: bf1, tex: bft1 },
  bf2: { data: bf2, tex: bft2 },
  bf3: { data: bf3, tex: bft3 },
  bf4: { data: bf4, tex: bft4 },
  bf5: { data: bf5, tex: bft5 },
});

// the Meshy fish (fish3d.js)
Object.assign(FISH_FILES, {
  gold1: { data: fish_gold1, tex: ftex_gold1 },
  gold2: { data: fish_gold2, tex: ftex_gold2 },
  fantail1: { data: fish_fantail1, tex: ftex_fantail1 },
  fantail2: { data: fish_fantail2, tex: ftex_fantail2 },
  celestial: { data: fish_celestial, tex: ftex_celestial },
  tuna: { data: fish_tuna, tex: ftex_tuna },
});
