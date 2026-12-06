async function mountDevicePhotos(parts, afterLayout) {
  const catalogURL = new URL('devices/catalog.json', document.baseURI);
  const response = await fetch(catalogURL);
  if (!response.ok) throw new Error('Device catalog: ' + response.status);
  const catalog = await response.json();
  const loadPhoto = (url, className) => {
    const image = new Image();
    image.alt = '';
    image.className = 'device-photo ' + className;
    return new Promise((resolve, reject) => {
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Photo unavailable: ' + url));
      image.src = new URL(url, catalogURL).href;
    });
  };

  return Promise.allSettled(catalog.devices.map(async device => {
    const part = parts[device.id];
    if (!part || !device.photo) return;
    const [image, face] = await Promise.all([
      loadPhoto(device.photo, device.frontPhoto ? 'contact-photo' : ''),
      device.frontPhoto ? loadPhoto(device.frontPhoto, 'closed-face') : null
    ]);
    const [x,y,w,h] = device.crop;
    const frame = document.createElement('div');
    frame.className = 'photo-frame';
    const screws = [...part.querySelectorAll('[data-terminal]')];

    function align(button, point) {
      button.style.left = (point[0]-x)*100/w+'%';
      button.style.top = (point[1]-y)*100/h+'%';
    }
    function crop(img) {
      Object.assign(img.style, {
        left: -x*100/w+'%', top: -y*100/h+'%',
        width: 100/w+'%', height: 100/h+'%'
      });
    }
    if (device.id !== 'X1') crop(image);
    if (device.id === 'X1') {
      for (const _ of device.terminals) frame.append(image.cloneNode());
    } else {
      frame.append(image);
    }
    for (const button of screws) {
      const label = button.dataset.terminal;
      if (device.hotspots[label]) align(button, device.hotspots[label]);
      if (device.aliases?.[label]) {
        button.textContent = device.aliases[label];
        button.dataset.display = device.aliases[label];
        button.setAttribute('aria-label', button.getAttribute('aria-label')+' / '+device.aliases[label]);
      }
    }
    if (face) frame.append(face);
    part.prepend(frame);
    part.classList.add('photographic','device-'+device.id);
    afterLayout();
  }));
}
