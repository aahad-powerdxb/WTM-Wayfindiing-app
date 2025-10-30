import React from "react";

function ListItem({ data, onClick }) {
  return (
    <div key={data.id} onClick={() => onClick(data)} className="link">
      <span dangerouslySetInnerHTML={{ __html: data.title }}></span>
      <span>{data.booth}</span>
    </div>
  );
}

export default ListItem;