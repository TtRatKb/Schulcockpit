/* V0.33.42: grade overview refresh separated from scoring. */
(function(){'use strict';const previous=render;render=function(){previous();const brand=document.querySelector('.brand small');if(brand)brand.textContent=state.settings.schoolYear+' · V0.33.42';};render();})();
