/* V0.33.52: durable course-delta drafts. */
(function(){
'use strict';
const previous=render;
render=function(){
 previous();
 const brand=document.querySelector('.brand small');
 if(brand)brand.textContent=state.settings.schoolYear+' · V0.33.52';
};
render();
})();
