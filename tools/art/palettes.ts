// Zenith, sky, haze, cloud shadow, sun, far rock, forest and canyon.
const worlds = [
  ['#3297ee', '#75dcff', '#fffac5', '#9eddf5', '#fffbd2', '#6ebee2', '#429fc3', '#147692'],
  ['#6976cc', '#ffa077', '#ffeda4', '#f4ad91', '#fff1a8', '#da8885', '#9e5d82', '#593e73'],
  ['#5643b8', '#d098ed', '#ffd0c1', '#ba91d8', '#fdebfd', '#a276c7', '#6257ae', '#3e418c'],
  ['#111442', '#3c4b97', '#e18eaa', '#625c99', '#fff3bf', '#50498b', '#363366', '#212254'],
  ['#386dd6', '#ffa5c3', '#fff3c1', '#f8bfcd', '#fffbce', '#ce8fc0', '#8368ae', '#43588e'],
  ['#247ecc', '#42d8e4', '#fff1bc', '#8adedb', '#fff2a7', '#5eb9bd', '#318eab', '#116379'],
  ['#183372', '#68b6e0', '#e7faff', '#97cbea', '#ecfbff', '#7d9ace', '#5274ad', '#28457d'],
  ['#181645', '#693a9a', '#fc8c89', '#854e99', '#ffddbd', '#6b509e', '#4d397e', '#292453'],
  ['#1a276f', '#6c79d4', '#ffcc9e', '#ad8bcd', '#fff1bd', '#836eb5', '#445698', '#243e72'],
]

// Leaf clusters from silhouette through reflected light to bright tips.
export const leaves = [
  ['#11384b', '#12524e', '#127054', '#21924c', '#55b93c', '#9adb39', '#d8f456', '#f4ffa8'],
  ['#43214d', '#742e4d', '#a74737', '#d1662e', '#f48e31', '#ffbc36', '#ffe65a', '#fff9a7'],
  ['#372356', '#612977', '#903a8a', '#b84d93', '#e26ca4', '#ff95c0', '#ffbec7', '#fff2c9'],
  ['#171a43', '#282457', '#343670', '#3b5080', '#5078a4', '#6eabc0', '#87dee6', '#d4feff'],
  ['#442452', '#7c335e', '#a8456d', '#d24b80', '#ff7997', '#ffa7a7', '#ffdfab', '#fffbc8'],
  ['#103451', '#115469', '#12736a', '#109585', '#31be8e', '#77e185', '#c6fb8d', '#fffac3'],
  ['#172445', '#283974', '#3e5a91', '#557eb4', '#679eca', '#9ed2ec', '#d7f4ff', '#ffffff'],
  ['#251439', '#381e5b', '#532878', '#673795', '#914bb0', '#c864bd', '#fa95c7', '#ffdebf'],
  ['#111f41', '#132f4e', '#174563', '#175766', '#277a69', '#47b670', '#9fe567', '#fff49a'],
]

export function palette(id: number) {
  const [top, sky, haze, shade, sun, far, mid, near] = worlds[id]
  return {
    top,
    sky,
    haze,
    shade,
    sun,
    far,
    mid,
    near,
    night: id === 3 || id === 7,
    stars: id === 2 || id === 3 || id >= 6,
    id,
  }
}
export type Palette = ReturnType<typeof palette>
