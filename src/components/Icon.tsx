import React from 'react';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { colors } from '../utils/theme';

interface Props {
  name: string;
  size?: number;
  color?: string;
}

export function Icon({ name, size = 18, color = colors.muted }: Props) {
  return <Ionicons name={name} size={size} color={color} />;
}
