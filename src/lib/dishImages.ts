import heroFeastImg from '../assets/images/hero_biryani_feast_1796653982144.jpg';
import biryaniImg from '../assets/images/hyderabadi_dum_biryani_1796653982545.jpg';
import amburBiryaniImg from '../assets/images/ambur_chicken_biryani_1796655588890.jpg';
import tandooriQtrImg from '../assets/images/tandoori_chicken_qtr_1796655590235.jpg';
import tandooriHalfImg from '../assets/images/tandoori_chicken_platter_1796653983102.jpg';
import tandooriFullImg from '../assets/images/tandoori_chicken_full_1796655593665.jpg';
import kababImg from '../assets/images/chicken_kabab_starter_1796655594391.jpg';
import chilliGobiImg from '../assets/images/crispy_chilli_gobi_1796653985521.jpg';
import rotiPlainImg from '../assets/images/tandoori_roti_plain_1796655595198.jpg';
import rotiButterImg from '../assets/images/tandoori_roti_butter_1796655621861.jpg';
import naanPlainImg from '../assets/images/plain_tandoori_naan_1796655624627.jpg';
import butterNaanImg from '../assets/images/classic_butter_naan_1796655624250.jpg';
import chickenCurryImg from '../assets/images/homestyle_chicken_curry_1796653984394.jpg';
import eggCurryImg from '../assets/images/egg_curry_handi_1796655594472.jpg';
import chickenFriedRiceImg from '../assets/images/wok_fried_rice_1796653986986.jpg';
import eggFriedRiceImg from '../assets/images/egg_fried_rice_1796655626348.jpg';
import chickenNoodlesImg from '../assets/images/chicken_hakka_noodles_1796655627387.jpg';
import eggNoodlesImg from '../assets/images/egg_hakka_noodles_1796655627434.jpg';
import type { DishImageKey } from '../types/sadhana.ts';

export const HERO_FEAST_IMAGE = heroFeastImg;

export interface DishImageConfig {
  src: string;
  label: string;
  positionClass: string;
}

export const DISH_IMAGES: Record<DishImageKey, DishImageConfig> = {
  biryani: {
    src: biryaniImg,
    label: 'Hyderabad Dum Biryani',
    positionClass: 'object-center',
  },
  ambur_biryani: {
    src: amburBiryaniImg,
    label: 'Ambur Chicken Biryani',
    positionClass: 'object-center',
  },
  tandoori_qtr: {
    src: tandooriQtrImg,
    label: 'Tandoori Chicken Qtr',
    positionClass: 'object-center',
  },
  tandoori: {
    src: tandooriHalfImg,
    label: 'Tandoori Chicken Half',
    positionClass: 'object-center',
  },
  tandoori_full: {
    src: tandooriFullImg,
    label: 'Tandoori Chicken Full',
    positionClass: 'object-center',
  },
  kabab: {
    src: kababImg,
    label: 'Chicken Kabab',
    positionClass: 'object-center',
  },
  chilli_gobi: {
    src: chilliGobiImg,
    label: 'Chilli Gobi',
    positionClass: 'object-center',
  },
  roti: {
    src: rotiPlainImg,
    label: 'Tandoori Roti',
    positionClass: 'object-center',
  },
  roti_butter: {
    src: rotiButterImg,
    label: 'Tandoori Roti Butter',
    positionClass: 'object-center',
  },
  naan_plain: {
    src: naanPlainImg,
    label: 'Naan Plain',
    positionClass: 'object-center',
  },
  butter_naan: {
    src: butterNaanImg,
    label: 'Butter Naan',
    positionClass: 'object-center',
  },
  chicken_curry: {
    src: chickenCurryImg,
    label: 'Chicken Curry',
    positionClass: 'object-center',
  },
  egg_curry: {
    src: eggCurryImg,
    label: 'Egg Curry',
    positionClass: 'object-center',
  },
  fried_rice: {
    src: chickenFriedRiceImg,
    label: 'Chicken Fried Rice',
    positionClass: 'object-center',
  },
  egg_fried_rice: {
    src: eggFriedRiceImg,
    label: 'Egg Fried Rice',
    positionClass: 'object-center',
  },
  noodles: {
    src: chickenNoodlesImg,
    label: 'Chicken Noodles',
    positionClass: 'object-center',
  },
  egg_noodles: {
    src: eggNoodlesImg,
    label: 'Egg Noodles',
    positionClass: 'object-center',
  },
};

export const IMAGE_KEY_OPTIONS: { value: DishImageKey; label: string }[] = [
  { value: 'biryani', label: 'Hyderabad Dum Biryani' },
  { value: 'ambur_biryani', label: 'Ambur Chicken Biryani' },
  { value: 'tandoori_qtr', label: 'Tandoori Chicken Qtr' },
  { value: 'tandoori', label: 'Tandoori Chicken Half' },
  { value: 'tandoori_full', label: 'Tandoori Chicken Full' },
  { value: 'kabab', label: 'Chicken Kabab' },
  { value: 'chilli_gobi', label: 'Chilli Gobi' },
  { value: 'roti', label: 'Tandoori Roti' },
  { value: 'roti_butter', label: 'Tandoori Roti Butter' },
  { value: 'naan_plain', label: 'Naan Plain' },
  { value: 'butter_naan', label: 'Butter Naan' },
  { value: 'chicken_curry', label: 'Chicken Curry' },
  { value: 'egg_curry', label: 'Egg Curry' },
  { value: 'fried_rice', label: 'Chicken Fried Rice' },
  { value: 'egg_fried_rice', label: 'Egg Fried Rice' },
  { value: 'noodles', label: 'Chicken Noodles' },
  { value: 'egg_noodles', label: 'Egg Noodles' },
];
