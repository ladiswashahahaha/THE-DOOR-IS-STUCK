import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {quantize,reorder,weld,dedup,prune,meshopt} from '@gltf-transform/functions';import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer';
await MeshoptEncoder.ready;const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
io.setLogger&&0;const name=process.argv[2]??'models',d=await io.read(`./out/${name}.glb`); // node pack.mjs gear
await d.transform(weld(),dedup({propertyTypes:['Accessor','Mesh']}),meshopt({encoder:MeshoptEncoder,level:'medium',quantizePosition:14,quantizeTexcoord:14}));await io.write(`../assets/${name}.glb`,d);
