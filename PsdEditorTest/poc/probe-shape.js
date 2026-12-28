var doc = app.activeDocument;
var shape = doc.findLayer("B8 shape");
var st = shape.getShape();
console.log(JSON.stringify({
    editable: st.editable,
    hasPath: !!st.path,
    subpaths: st.path ? st.path.subpaths.length : 0,
    firstSub: st.path && st.path.subpaths[0] ? {
        closed: st.path.subpaths[0].closed,
        nodes: st.path.subpaths[0].nodes ? st.path.subpaths[0].nodes.length : 0
    } : null,
    fill: st.fill, stroke: st.stroke,
    liveShapes: st.liveShapes || null,
    parts: st.parts ? st.parts.length : null
}, null, 2));
