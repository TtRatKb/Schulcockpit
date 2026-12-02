/* V0.33.51: safe content synchronization for unconfirmed lesson cards. */
(function(){
'use strict';
const previous=render;
render=function(){
 previous();
 const brand=document.querySelector('.brand small');
 if(brand)brand.textContent=state.settings.schoolYear+' · V0.33.51';
};
render();
})();
