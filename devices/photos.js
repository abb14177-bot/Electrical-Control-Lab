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
    crop(image);
    if (device.terminalBlockHotspots) {
      screws.forEach((button, index) => {
        const module = document.createElement('div');
        module.className = 'photo-terminal-block';
        module.style.left = index*100/screws.length+'%';
        module.style.width = 100/screws.length+'%';
        const ns = 'http://www.w3.org/2000/svg';
        const photo = document.createElementNS(ns, 'svg');
        photo.setAttribute('viewBox', '0 0 1 1');
        photo.setAttribute('preserveAspectRatio', 'none');
        const rotated = document.createElementNS(ns, 'image');
        rotated.setAttribute('href', image.src);
        rotated.setAttribute('width', '1');
        rotated.setAttribute('height', '1');
        rotated.setAttribute('preserveAspectRatio', 'none');
        rotated.setAttribute('transform', 'translate(1 0) rotate(90)');
        photo.append(rotated);
        module.append(photo);
        frame.append(module);
        for (const [port, point] of Object.entries(device.terminalBlockHotspots)) {
          const target = port === 'incoming' ? button : button.cloneNode(true);
          target.style.left = (index + (1-point[1]))*100/screws.length+'%';
          target.style.top = point[0]*100+'%';
          target.setAttribute('aria-label', button.dataset.terminal+' · '+(port === 'incoming'?'دخول':'خروج'));
          if (target !== button) {
            target.dataset.port=port;
            target.onclick=()=>pick(target,target.dataset.net,target.getAttribute('aria-label'));
            part.append(target);
          }
        }
      });
    } else {
      frame.append(image);
      for (const button of screws) {
        const label = button.dataset.terminal;
        if (device.hotspots[label]) align(button, device.hotspots[label]);
        if (device.aliases?.[label]) {
          button.textContent=device.aliases[label];
          button.setAttribute('aria-label',button.getAttribute('aria-label')+' / '+device.aliases[label]);
        }
      }
    }
    if (face) frame.append(face);
    part.prepend(frame);
    part.classList.add('photographic','device-'+device.id);
    afterLayout();
  }));
}
