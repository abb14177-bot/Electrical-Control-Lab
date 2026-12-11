const ProbeControls = (() => {
  function attach({board, meter, select, move}) {
    const dock=document.createElement('aside');
    dock.className='probe-dock';
    dock.setAttribute('aria-label','أدوات القياس قرب اللوحة');
    dock.hidden=true;
    const output=document.createElement('output');
    output.setAttribute('aria-label','القراءة الحالية');
    const buttons=[];
    const handles=[];
    let connected=[], active=0, mode='V', drag=null, frame=0;

    function button(index,marker) {
      const node=document.createElement('button');
      node.type='button';
      node.className=(marker?'probe-marker':'probe-choice')+' probe-'+(index?'black':'red');
      node.textContent=index?'COM':'V';
      node.setAttribute('aria-label',index?'المجس الأسود COM':'المجس الأحمر V');
      node.onclick=event=>{
        if(event.detail&&node.dataset.dragged){delete node.dataset.dragged;return;}
        select(index);
      };
      node.addEventListener('pointerdown',event=>{
        if(!event.isPrimary||event.button!==0)return;
        delete node.dataset.dragged;
        node.setPointerCapture(event.pointerId);
        drag={id:event.pointerId,x:event.clientX,y:event.clientY,index,node,moving:false};
      });
      node.addEventListener('pointermove',event=>{
        if(drag?.id!==event.pointerId)return;
        if(!drag.moving&&Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<7)return;
        drag.moving=true;
        ghost.hidden=false;
        ghost.textContent=node.textContent;
        ghost.className='probe-ghost probe-'+(index?'black':'red');
        ghost.style.left=event.clientX+'px';
        ghost.style.top=event.clientY+'px';
      });
      node.addEventListener('pointerup',event=>{
        if(drag?.id!==event.pointerId)return;
        const dropped=drag.moving;
        cancel();
        if(!dropped)return;
        node.dataset.dragged='true';
        const terminal=document.elementFromPoint(event.clientX,event.clientY)?.closest('[data-node]');
        if(terminal&&board.contains(terminal))move(index,terminal);
      });
      node.addEventListener('pointercancel',cancel);
      node.addEventListener('lostpointercapture',cancel);
      return node;
    }
    const ghost=document.createElement('span');
    ghost.className='probe-ghost';
    ghost.hidden=true;
    ghost.setAttribute('aria-hidden','true');
    function cancel(){
      drag=null;
      ghost.hidden=true;
    }
    for(let i=0;i<2;i++){
      buttons.push(button(i,false));
      handles.push(button(i,true));
    }
    dock.append(...buttons,output);
    document.body.append(dock,...handles,ghost);

    function position(){
      frame=0;
      const view=board.getBoundingClientRect(), readout=meter.getBoundingClientRect();
      const bottom=window.visualViewport?.height||innerHeight;
      const inBoard=view.bottom>0&&view.top<bottom;
      dock.hidden=!inBoard||(readout.bottom>0&&readout.top<bottom);
      document.body.classList.toggle('probe-dock-visible',!dock.hidden);
      connected.forEach((terminal,i)=>{
        const handle=handles[i], box=terminal?.getBoundingClientRect();
        handle.hidden=!box||!box.width||!box.height||mode==='T'||!inBoard||box.bottom<0||box.top>bottom||
          box.right<Math.max(0,view.left)||box.left>Math.min(innerWidth,view.right)||
          terminal.checkVisibility?.({visibilityProperty:true})===false;
        if(!handle.hidden){
          handle.style.left=(box.left+box.width/2+(i?-5:5))+'px';
          handle.style.top=(box.top+(i?box.height+20:-12))+'px';
        }
      });
    }
    function schedule(){
      if(!frame)frame=requestAnimationFrame(position);
    }
    window.addEventListener('scroll',schedule,{capture:true,passive:true});
    window.addEventListener('resize',schedule);
    window.visualViewport?.addEventListener('resize',schedule);
    new ResizeObserver(schedule).observe(board);

    return {
      update({targets,index,measurement,value}){
        connected=[targets[0],targets[1]];
        active=index;
        mode=measurement;
        output.textContent=value;
        buttons.forEach((node,i)=>{
          node.hidden=mode==='T';
          node.setAttribute('aria-pressed',String(i===active));
          handles[i].setAttribute('aria-pressed',String(i===active));
        });
        schedule();
      }
    };
  }
  return {attach};
})();
