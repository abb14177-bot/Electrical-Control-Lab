async function mountDevicePhotos(parts, afterLayout) {
  const catalogURL = new URL('devices/catalog.json', document.baseURI);
  const response = await fetch(catalogURL);
  if (!response.ok) throw new Error('Device catalog: ' + response.status);
  const catalog = await response.json();
  configurePhotoViewer(catalog.devices, catalogURL);
  const loadPhoto = (url, className, detailURL) => {
    const image = new Image();
    image.alt = '';
    image.className = 'device-photo ' + className;
    return new Promise((resolve, reject) => {
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Photo unavailable: ' + url));
      if (detailURL) {
        const primary = new URL(url,catalogURL).href;
        const high = new URL(detailURL,catalogURL).href;
        image.srcset = `${primary} 1x, ${high} 2x`;
      }
      image.src = new URL(url, catalogURL).href;
    });
  };

  function placePhoto(part, device, image, face) {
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
        button.setAttribute('aria-label', button.getAttribute('aria-label')+' / '+device.aliases[label]);
      }
    }
    if (face) frame.append(face);
    part.prepend(frame);
    part.classList.add('photographic','device-'+device.id);
  }

  return Promise.allSettled(catalog.devices.map(async device => {
    const target = parts[device.id];
    if (!target || !device.photo) return;
    const [image, face] = await Promise.all([
      loadPhoto(device.photo, device.frontPhoto ? 'contact-photo' : '', device.detailPhoto),
      device.frontPhoto ? loadPhoto(device.frontPhoto, 'closed-face') : null
    ]);
    for (const [index,part] of [target].flat().entries()) {
      placePhoto(part, device, index ? image.cloneNode() : image, index ? face?.cloneNode() : face);
    }
    afterLayout();
  }));
}


function configurePhotoViewer(devices, catalogURL) {
  const picker = document.getElementById('deviceViewer');
  const dialog = document.getElementById('deviceDetail');
  const image = document.getElementById('detailImage');
  const zoom = document.getElementById('detailZoom');
  const scroller = dialog.querySelector('.detail-scroll');
  for (const device of devices.filter(item => item.photo)) {
    picker.add(new Option(device.id, device.id));
  }
  picker.disabled = false;
  picker.addEventListener('change', () => {
    const device = devices.find(item => item.id === picker.value);
    if (!device) return;
    const label = [device.id, device.model].filter(Boolean).join(' · ');
    document.getElementById('deviceDetailTitle').textContent = label;
    image.alt = label;
    image.onerror = () => {
      image.onerror = null;
      image.src = new URL(device.photo, catalogURL).href;
    };
    image.src = new URL(device.detailPhoto || device.photo, catalogURL).href;
    dialog.showModal();
  });
  zoom.addEventListener('click', () => {
    const expanded = zoom.getAttribute('aria-pressed') !== 'true';
    zoom.setAttribute('aria-pressed', String(expanded));
    zoom.textContent = expanded ? 'عرض كامل' : 'تكبير الصورة';
    dialog.classList.toggle('detail-expanded', expanded);
    if (!expanded) scroller.scrollTo(0, 0);
  });
  dialog.addEventListener('close', () => {
    picker.value = '';
    if (zoom.getAttribute('aria-pressed') === 'true') zoom.click();
    picker.focus();
  });
}
