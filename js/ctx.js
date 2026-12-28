// Shared game state that every module reads. Kept in one small file so modules do not import each other in circles.
import * as THREE from '../vendor/three.module.min.js';

export const G = {
  t: 0,                         // seconds since the stage started
  mode: 'title',                // title | play | paused | result
  phase: 'idle',                // intro | walk | fight | clear | outro | dead | done
  idx: 0,                       // stage number, from 0
  def: null,                    // the stage's entry in LEVELS
  layout: null,                 // fight positions built by the world
  stopIdx: -1,                  // current or next fight
  railS: 0,                     // how far along the rail the player is
  eye: new THREE.Vector3(),     // camera position
  stats: { score: 0, shots: 0, hits: 0, kills: 0, hurt: 0, streak: 0, best: 0, time: 0 },
  hooks: {},                    // callbacks set by main.js: hurt, bounty, callout, give
};
