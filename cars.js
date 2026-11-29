// The garage: every 3D car on the intro page, with its credit.
// Models are CC BY 4.0 unless a license is given (credit shown on credits.html).
// yaw: turn (radians) that points the model's nose toward +z after loading.
export const CARS = [
  {
    id: "ferrari-458", name: "Ferrari 458 Italia", file: "models/ferrari.glb", special: "458", paintable: true,
    credit: { title: "Ferrari 458 Italia", author: "vicent091036", authorUrl: "https://sketchfab.com/vicent091036", source: "https://sketchfab.com/models/57bf6cc56931426e87494f554df1dab6", license: "Shared in the three.js examples" },
  },
  {
    id: "lamborghini-huracan", name: "Lamborghini Huracán GT3", file: "models/lamborghini-huracan-gt3.glb", yaw: 0,
    credit: { title: "Lamborghini Huracan GT3 - Squadra Corse SDC", author: "SDC", authorUrl: "https://sketchfab.com/3Duae", source: "https://sketchfab.com/3d-models/lamborghini-huracan-gt3-squadra-corse-sdc-648132e9899844c69b89afb1f1585353" },
  },
  {
    id: "porsche-930", name: "Porsche 911 Turbo (930)", file: "models/porsche-911-turbo.glb", yaw: Math.PI,
    credit: { title: "FREE 1975 Porsche 911 (930) Turbo", author: "Karol Miklas", authorUrl: "https://sketchfab.com/karolmiklas", source: "https://sketchfab.com/3d-models/free-1975-porsche-911-930-turbo-8568d9d14a994b9cae59499f0dbed21e" },
  },
  {
    id: "pagani-huayra", name: "Pagani Huayra", file: "models/pagani-huayra.glb", yaw: Math.PI,
    credit: { title: "Pagani Huayra [Free]", author: "Black Snow", authorUrl: "https://sketchfab.com/BlackSnow02", source: "https://sketchfab.com/3d-models/pagani-huayra-free-c2d61a9f53a54a229547bb76e4b71e25" },
  },
  {
    id: "bugatti-chiron", name: "Bugatti Chiron Profilée", file: "models/bugatti-chiron.glb", yaw: Math.PI,
    credit: { title: "2023 Bugatti Chiron Profilee", author: "DisneyCars", authorUrl: "https://sketchfab.com/supercarmodels", source: "https://sketchfab.com/3d-models/2023-bugatti-chiron-profilee-6da5092ee455446cb050e4c6b4a3ac05" },
  },
  {
    id: "koenigsegg-jesko", name: "Koenigsegg Jesko", file: "models/koenigsegg-jesko.glb", yaw: Math.PI,
    credit: { title: "2020 Koenigsegg Jesko", author: "Ddiaz Design", authorUrl: "https://sketchfab.com/ddiaz-design", source: "https://sketchfab.com/3d-models/2020-koenigsegg-jesko-c657f51fb0db43e38fea172dfa385287" },
  },
  {
    id: "ferrari-f40", name: "Ferrari F40", file: "models/ferrari-f40.glb", yaw: Math.PI,
    credit: { title: "Ferrari f40", author: "Black Snow", authorUrl: "https://sketchfab.com/BlackSnow02", source: "https://sketchfab.com/3d-models/ferrari-f40-52a66c41cfcd4f999fb1b1c49bf24d70" },
  },
];
