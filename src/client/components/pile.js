import React from "react";
import styled from "styled-components";

const CardImg = styled.img`
  position: absolute;
  height: auto;
  width: 100%;
  border-radius: 5px;
  filter: drop-shadow(0 2px 2px #00000018);
  &[aria-pressed="true"] {
    outline: 4px solid #ffd700;
    filter: brightness(1.12);
  }
`;

export const Card = ({
  card,
  top,
  left,
  selected,
  onClick,
  onDragStart,
  onDragEnd,
  disabled,
  readOnly = false,
}) => (
  <CardImg
    src={
      card.up
        ? `/images/${card.value}_of_${card.suit}.png`
        : "/images/face_down.jpg"
    }
    alt={card.up ? `${card.value} of ${card.suit}` : "Face-down card"}
    style={{ left: `${left}%`, top: `${top}px` }}
    role={readOnly ? undefined : "button"}
    tabIndex={readOnly ? undefined : disabled ? -1 : 0}
    aria-pressed={selected}
    aria-disabled={readOnly ? undefined : Boolean(disabled)}
    draggable={!readOnly && !disabled && card.up}
    onClick={readOnly || disabled ? undefined : onClick}
    onKeyDown={
      readOnly || disabled
        ? undefined
        : (ev) => {
            if (ev.key === "Enter" || ev.key === " ") {
              ev.preventDefault();
              onClick(ev);
            }
          }
    }
    onDragStart={readOnly ? undefined : onDragStart}
    onDragEnd={readOnly ? undefined : onDragEnd}
  />
);

const PileBase = styled.div`
  margin: 5px;
  position: relative;
  display: inline-block;
  border: 1px dashed #ffffff65;
  background: #0a302b28;
  border-radius: 8px;
  width: 12%;
`;

export const Pile = ({
  name,
  cards = [],
  spacing = 8,
  horizontal = false,
  selection,
  disabled,
  onClick,
  onDragStart,
  onDrop,
  onDragEnd,
}) => (
  <PileBase
    aria-label={name}
    onClick={(ev) => {
      ev.stopPropagation();
      if (!disabled) onClick(-1);
    }}
    onDragOver={(ev) => {
      ev.preventDefault();
      ev.dataTransfer.dropEffect = disabled ? "none" : "move";
    }}
    onDrop={(ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (!disabled) onDrop();
    }}
  >
    <div
      role="button"
      aria-disabled={Boolean(disabled)}
      aria-label={`${name}${cards.length ? "" : " (empty)"}`}
      tabIndex={disabled ? -1 : 0}
      onKeyDown={(ev) => {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          ev.stopPropagation();
          if (!disabled) onClick(-1);
        }
      }}
      style={{
        boxSizing: "content-box",
        paddingTop: "140%",
        height: horizontal ? 0 : Math.max(0, cards.length - 1) * spacing * 3,
      }}
    />
    {cards.map((card, i) => (
      <Card
        key={card.up ? `${card.suit}:${card.value}` : `hidden:${i}`}
        card={card}
        top={horizontal ? 0 : i * spacing * 3}
        left={horizontal ? i * spacing : 0}
        selected={selection?.src === name && i >= selection.index}
        disabled={disabled}
        onClick={(ev) => {
          ev.stopPropagation();
          onClick(i);
        }}
        onDragStart={(ev) => onDragStart(ev, i)}
        onDragEnd={onDragEnd}
      />
    ))}
  </PileBase>
);
