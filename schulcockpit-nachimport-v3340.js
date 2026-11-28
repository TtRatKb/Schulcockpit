/* V0.33.40: empty-result and replacement controls. */
(function(){'use strict';const previous=render;render=function(){previous();const brand=document.querySelector('.brand small');if(brand)brand.textContent=state.settings.schoolYear+' · V0.33.40';};render();})();
