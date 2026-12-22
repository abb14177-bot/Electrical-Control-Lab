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

  function placePhoto(part, device, image, face, socketImage) {
    const screws = [...part.querySelectorAll('[data-terminal]')];
    function mountImage(spec, photo, top=0, height=1, isSocket=false) {
      const [x,y,w,h] = spec.crop;
      const frame = document.createElement('div');
      frame.className = 'photo-frame';
      if (height!==1) {
        frame.style.top=top*100+'%';
        frame.style.bottom=(1-top-height)*100+'%';
      }
      if (device.id === 'X1') {
        for (const _ of device.terminals) frame.append(photo.cloneNode());
      } else {
        Object.assign(photo.style, {
          left: -x*100/w+'%', top: -y*100/h+'%',
          width: 100/w+'%', height: 100/h+'%'
        });
        frame.append(photo);
      }
      for (const button of screws) {
        const label = button.dataset.terminal;
        const point = spec.hotspots?.[label];
        if (point) {
          const left=(point[0]-x)/w;
          const vertical=top+(point[1]-y)*height/h;
          if (isSocket) {
            // Keep the accessible targets apart while the leads land on the screws.
            button.dataset.socketX=left;
            button.dataset.socketY=vertical;
          } else {
            button.style.left=left*100+'%';
            button.style.top=vertical*100+'%';
          }
        }
        if (spec.aliases?.[label]) {
          button.textContent = spec.aliases[label];
          button.setAttribute('aria-label', button.getAttribute('aria-label')+' / '+spec.aliases[label]);
        }
      }
      part.prepend(frame);
      return frame;
    }
    const socketStart=.48;
    const frame=mountImage(device,image,0,socketImage?socketStart:1);
    if (face) frame.append(face);
    if (socketImage) {
      mountImage(device.socket,socketImage,socketStart,1-socketStart,true);
      part.classList.add('labeled-socket');
    }
    part.classList.add('photographic','device-'+device.id);
  }

  return Promise.allSettled(catalog.devices.map(async device => {
    const target = parts[device.id];
    if (!target || !device.photo) return;
    const [image, face, socket] = await Promise.all([
      loadPhoto(device.photo, device.frontPhoto ? 'contact-photo' : '', device.detailPhoto),
      device.frontPhoto ? loadPhoto(device.frontPhoto, 'closed-face') : null,
      device.socket ? loadPhoto(device.socket.photo,'') : null
    ]);
    for (const [index,part] of [target].flat().entries()) {
      placePhoto(part, device, index?image.cloneNode():image, index?face?.cloneNode():face,
        index?socket?.cloneNode():socket);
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
  const choices=devices.filter(item => item.photo).flatMap(device=>
    device.socket ? [device,{...device.socket,id:device.socket.model}] : [device]);
  for (const device of choices) {
    picker.add(new Option(device.id, device.id));
  }
  picker.disabled = false;
  picker.addEventListener('change', () => {
    const device = choices.find(item => item.id === picker.value);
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
