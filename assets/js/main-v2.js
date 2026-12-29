const toggle=document.querySelector('.menu-toggle');const links=document.querySelector('.navlinks');
if(toggle&&links){toggle.addEventListener('click',()=>{links.classList.toggle('open');toggle.setAttribute('aria-expanded',links.classList.contains('open')?'true':'false')})}
