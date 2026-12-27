'use strict';
function generate(){
  require('../study/examples').examples();
  require('../study/context').context();
  require('../study/household').household();
  require('../study/observe').observation();
  require('../study/limits').limits();
  require('../study/buffers').buffers();
  require('./figures').figures();
  require('./build').build();
}
if(require.main===module)generate();
module.exports={generate};
