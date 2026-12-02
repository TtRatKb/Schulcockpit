/* V0.33.50: linear competency-evidence integrity reconciliation. */
(function(){
'use strict';
const previous=render;
render=function(){
 previous();
 const brand=document.querySelector('.brand small');
 if(brand)brand.textContent=state.settings.schoolYear+' · V0.33.50';
};
render();
})();
