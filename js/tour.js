// The guided tour: each step sets the camera, the layers and what is highlighted.
const ALL = ['casco', 'apendices', 'cubierta', 'lonas', 'aparejo', 'velas', 'interior', 'motor', 'bote'];
const INSIDE = ['casco', 'apendices', 'interior', 'motor', 'bote'];

export const TOUR = [
  { title: 'Bienvenido a bordo de Kiltro', view: 'general', layers: ALL, sails: 'enrolladas',
    text: 'Este es un modelo 3D del Jeanneau 57. Con un dedo (o el mouse) lo giras, con dos lo acercas o lo mueves. Toca cualquier pieza para ver qué es. Este recorrido te muestra las partes una por una.' },
  { title: 'El casco y la quilla', view: 'bajo', layers: ['casco', 'apendices', 'motor'], select: 'quilla',
    text: 'Debajo del agua: la quilla con un bulbo de fierro de 6 toneladas que mantiene el barco derecho, el timón atrás y la hélice. Adelante, el túnel del bow thruster para maniobrar en el puerto.' },
  { title: 'El mástil y las velas', view: 'aparejo', layers: ALL, sails: 'izadas', select: 'velas',
    text: 'Así se ve navegando. La mayor sale de adentro del mástil y el génova se desenrolla del estay de proa. Las dos se enrollan desde el cockpit, sin ir a la proa. Arriba de la cubierta, el mástil mide unos 22 m.' },
  { title: 'La cubierta', view: 'arriba', layers: ['casco', 'cubierta', 'aparejo', 'apendices'], sails: 'enrolladas', select: 'cubierta',
    text: 'Vista desde arriba: los pasillos de teca, el techo del salón con sus escotillas, el cockpit con la mesa y las dos ruedas atrás.' },
  { title: 'El cockpit', view: 'cockpit', layers: ALL, select: 'ruedas',
    text: 'Desde aquí se maneja todo: las ruedas con sus instrumentos, los winches, el plotter en la punta de la mesa. Arriba, el bimini y la capota color topo.' },
  { title: 'Por dentro: los planos', plan: 'planta', layers: INSIDE,
    text: 'El plano del interior visto desde arriba, como lo dibuja un arquitecto: cortado a la altura de la mesa. Adelante la cabina del armador, al medio el salón, la cocina y la navegación, y atrás las dos cabinas con camas individuales.' },
  { title: 'El salón', view: 'salon', layers: ['casco', 'interior', 'motor', 'apendices'], cutH: 1.05, select: 'salon',
    text: 'Le sacamos el techo, como a una casa de muñecas. El salón tiene el sofá a babor y la mesa con dos sillones a estribor. Detrás está la cocina en U.' },
  { title: 'La sala de máquinas', view: 'maquinas', layers: ['casco', 'apendices', 'interior', 'motor', 'combustible'], cutH: 0.55, select: 'motor',
    text: 'Debajo de la escala de entrada está el motor diésel de 140 hp, con el eje que baja hasta la hélice. Bajo el piso del salón van el generador y los estanques de combustible.' },
  { title: 'Los sistemas', view: 'sistemas', layers: ['casco', 'apendices', 'motor', 'electrico', 'agua', 'combustible'], cutH: 1.2, select: 'cables-dc',
    text: 'Rojo: la corriente de las baterías. Amarillo: los 230 V del muelle y del generador. Azul: el agua. Naranja: el combustible. Los recorridos son ilustrativos: muestran qué se conecta con qué, no el camino exacto de cada cable.' },
  { title: 'El garaje y el bote', view: 'popa', layers: ALL, garage: 1, select: 'bote',
    text: 'El espejo de popa baja y queda como plataforma de baño. Adentro, atravesado, va el bote inflable. Mira cómo sale.' },
  { title: 'Ahora te toca a ti', view: 'general', layers: ALL, garage: 0,
    text: 'En el panel puedes prender y apagar capas, separar las piezas con "Despiece", cortar el barco a la altura que quieras, y ver los planos. Toca una pieza y elige "Ver sola" para mirarla aparte.' },
];
