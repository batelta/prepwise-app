import { layoutOS } from "./layoutOS";
import React, { useState } from 'react';
import { View,Dimensions ,KeyboardAvoidingView, Text, TextInput, TouchableOpacity, StyleSheet,Platform,ScrollView} from 'react-native';
import { useFonts } from 'expo-font';
import { Inter_400Regular,
  Inter_300Light, Inter_700Bold,Inter_100Thin,
  Inter_200ExtraLight } from '@expo-google-fonts/inter';
  import CustomPopup from "./CustomPopup"; 
  import Icon from 'react-native-vector-icons/MaterialCommunityIcons'; 
  import LanguageSelector from './LanguageSelector';
 import { useContext } from 'react';
 import { UserContext } from './UserContext'; // adjust the path
import {apiUrlStart} from './api';
import { signIn } from './session';

  const { width } = Dimensions.get('window');


const SignUpJobSeeker = ({navigation}) => {
  const { setLoggedUser} = useContext(UserContext);

  const [successPopupVisible, setSuccessPopupVisible] = useState(false);
  const [errorPopupVisible, setErrorPopupVisible] = useState(false);

     ///////////////////////////////

     const [FirstNametext, setFirstNameText] = useState("");
     const [FirstNameError, setFirstNameError] = useState(""); //for validating the first name
   
     const handleFirstNameChange = (text) => {
       setFirstNameText(text);
         // If input is empty, clear the error message
       if(!text.trim()) {
         setFirstNameError(""); 
        // If input is not valid (only letters, max 15), show error message// .test() checks if the input matches the regex pattern
       } else if (!/^[A-Za-z]{1,15}$/.test(text.trim())) {
         setFirstNameError("Only letters, up to 15 characters.");
       } else {
         setFirstNameError(""); // Clear error if input becomes valid
       }
     };
   
     const [LastNametext, setLastNameText] = useState("");
     const [LastNameError, setLastNameError] = useState(""); //for validating the Last name
   
     const handleLastNameChange = (text) => {
       setLastNameText(text);
      // If input is empty, clear the error message
     if (!text.trim()) {
       setLastNameError(""); // Clear error if input is empty// .test() checks if the input matches the regex pattern
     } else if (!/^[A-Za-z]{1,15}$/.test(text.trim())) {
       setLastNameError("Only letters, up to 15 characters.");
     } else {
       setLastNameError(""); // Clear error if input becomes valid
     }
   };
   
     const [Emailtext, setEmailText] = useState("");
     const [EmailError, setEmailError] =useState(""); //for validating the Email
   
     const handleEmailChange = (text) => {
       setEmailText(text);
      // If input is empty, clear the error message
      if (!text.trim()) {
       setEmailError(""); // Clear error if input is empty // .test() checks if the input matches the regex pattern
     } else if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(text.trim())) {
       setEmailError("Enter a valid email address.");
     } else {
       setEmailError(""); // Clear error if input becomes valid
     }
   };
   
   const [secureText, setSecureText] = useState(true); // State to toggle password visibility
     const [Passwordtext, setPasswordText] = useState("");
     const [PasswordError, setPasswordError] = useState(""); //for validating the password
     const handlePasswordChange = (text) => {
       setPasswordText(text);
      // If input is empty, clear the error message
      if (!text.trim()) {
       setPasswordError(""); // Clear error if input is empty // .test() checks if the input matches the regex pattern
     } else if (!/^[A-Za-z0-9]{5,10}$/.test(text.trim())) {
       setPasswordError("Password must be 5-10 characters.");
     } else {
       setPasswordError(""); // Clear error if input becomes valid
     }
   };
   
   //this is sent as a prop to language selector component
   const [selectedLanguages, setSelectedLanguages] = useState([]);
   
    const [FielderrorPopupVisible, setFieldErrorPopupVisible] = useState(false);
    const [fieldErrorMessage, setFieldErrorMessage] = useState('');
    const [fieldErrorIcon, setFieldErrorIcon] = useState('alert-circle-outline');

    const [signUpError, setSignUpError] = useState("");
    const [sending, setSending] = useState(false);
    const showSignUpError = (message) => {
      setSignUpError(message);
      setErrorPopupVisible(true);
    };
 
    
     // the career field, the roles and the experience are filled later, by the career chat
     const addNewUser=async (FirstNametext,LastNametext,Emailtext,Passwordtext,selectedLanguages)=>{
       const nameRegex = /^[A-Za-z]{1,15}$/;
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  const passwordRegex = /^[A-Za-z0-9]{5,10}$/; // 5-10 characters, letters and numbers only

  // First Name validation
  if (!FirstNametext?.trim()) {
    setFieldErrorMessage("Please enter your first name.");
    setFieldErrorIcon("account-outline");
    setFieldErrorPopupVisible(true);
    return false; // Return false to indicate validation failed
  }
  if (!nameRegex.test(FirstNametext.trim())) {
    setFieldErrorMessage("First name: Only letters, up to 15 characters.");
    setFieldErrorIcon("account-outline");
    setFieldErrorPopupVisible(true);
    return false;
  }

  // Last Name validation
  if (!LastNametext?.trim()) {
    setFieldErrorMessage("Please enter your last name.");
    setFieldErrorIcon("account-outline");
    setFieldErrorPopupVisible(true);
    return false;
  }
  if (!nameRegex.test(LastNametext.trim())) {
    setFieldErrorMessage("Last name: Only letters, up to 15 characters.");
    setFieldErrorIcon("account-outline");
    setFieldErrorPopupVisible(true);
    return false;
  }

  // Email validation
  if (!Emailtext?.trim()) {
    setFieldErrorMessage("Please enter your email.");
    setFieldErrorIcon("email-outline");
    setFieldErrorPopupVisible(true);
    return false;
  }
  if (!emailRegex.test(Emailtext.trim())) {
    setFieldErrorMessage("Enter a valid email address.");
    setFieldErrorIcon("email-outline");
    setFieldErrorPopupVisible(true);
    return false;
  }

  // Password validation - THIS IS THE KEY FIX
  if (!Passwordtext?.trim()) {
    setFieldErrorMessage("Please enter your password.");
    setFieldErrorIcon("lock-outline");
    setFieldErrorPopupVisible(true);
    return false;
  }
  if (!passwordRegex.test(Passwordtext.trim())) {
    setFieldErrorMessage("Password must be 5-10 characters long and contain only letters and numbers.");
    setFieldErrorIcon("lock-outline");
    setFieldErrorPopupVisible(true);
    return false;
  }
        if (!selectedLanguages || selectedLanguages.length === 0) {
          setFieldErrorMessage("Please select at least one language.");
          setFieldErrorIcon("translate");
          setFieldErrorPopupVisible(true);          
          return;
        }
        
         try{
           console.log("Sending request to API...");
       const isMentor=false;
       const API_URL = `${apiUrlStart}/api/Users` 
console.log('url:',API_URL)


const formData = new FormData();

formData.append("FirstName", FirstNametext.trim());
formData.append("LastName", LastNametext.trim());
formData.append("Email", Emailtext.trim());
formData.append("Password", Passwordtext.trim());
formData.append("Company",  ["string"] );
formData.append("Picture", "string"); // no picture
formData.append("Language",selectedLanguages);
formData.append("IsMentor", isMentor);
formData.append("IsHr", isMentor);
formData.append("MentoringType", "");
formData.append("Gender", "Male");

const response = await fetch(API_URL, {
  method: "POST",
  body: formData,
});

const responseClone = response.clone(); // for checking
const text = await responseClone.text(); // for checking

console.log("Response status:", response.status);
console.log("Response body:", text);

if (response.ok) {
  const result = await response.json(); // for checking
  console.log("✅ User created:", result);
  await loginAsUser(Emailtext.trim(), Passwordtext.trim());
} else {
  showSignUpError(response.status === 409
    ? "This email already has an account. Log in instead, or use another email."
    : "Something went wrong and the account was not created. Please try again.");
}
} catch (error) {
console.log("Registration error:", error);
showSignUpError("Can't reach PrepWise. Check your connection and try again.");
}
};
   



  //////////////////////////
///here we are fetching the new user info from our database in order to save his info in the local storage
const loginAsUser = async (email, password) => {
    try {
      const signedIn = await signIn(email, password);
      if (!signedIn) throw new Error('Failed to find user');

      setLoggedUser(signedIn.user);
      setSuccessPopupVisible(true);
    } catch (error) {
      console.log(error);
      showSignUpError("Your account was created, but signing in failed. Please log in.");
    }
  };
  const [fontsLoaded] = useFonts({
      Inter_400Regular,
      Inter_700Bold,
      Inter_100Thin,
      Inter_200ExtraLight,
      Inter_300Light
    });
  



  const appliedStyles = layoutOS === 'web' ? Webstyles : styles;
  
  return (

<ScrollView contentContainerStyle={styles.scrollViewContent}>
    
    <View style={appliedStyles.container}>
       
    {/**  <Image source={require('./assets/prepWise Logo.png')}
      style={styles.logo}/> */}
      {successPopupVisible && (
            <View style={styles.overlay}>
                    <CustomPopup visible={successPopupVisible}
                  onDismiss={() => {
                    setSuccessPopupVisible(false);
                    // after closing the popup: the career chat, with the home page behind it
                    navigation.reset({ index: 1, routes: [{ name: "HomePage" }, { name: "CareerChat" }] });
                  }}
                    icon="check-circle" message="User Signed Up successfully!"
                     />
                     </View>   )}
                     {errorPopupVisible && (
            <View style={styles.overlay}>
                    <CustomPopup visible={errorPopupVisible}
                  onDismiss={() => {
                    setErrorPopupVisible(false);
                  }}
                    icon="alert-circle-outline" message={signUpError}
                     />
                     </View>   )}
                     {FielderrorPopupVisible && (
                    <View style={styles.overlay}>
                      <CustomPopup
                        visible={FielderrorPopupVisible}
                        onDismiss={() => setFieldErrorPopupVisible(false)}
                        icon={fieldErrorIcon}
                        message={fieldErrorMessage}
                      />
                    </View>
                  )}
      <View style={appliedStyles.loginBox}>
      
<Text style={appliedStyles.intro}>Just the basics. Next, a short chat will help you find the job titles that fit you.</Text>

<View style={appliedStyles.rowPair}>
  <View style={appliedStyles.inputBlock}>
<Text style={appliedStyles.inputTitle}>First Name</Text>

  <TextInput
    style={appliedStyles.halfInput}
    placeholder="First Name"
    placeholderTextColor="#888"
    value={FirstNametext}
    onChangeText={handleFirstNameChange}
  />
  {FirstNameError ? <Text style={{ color: "#003D5B",marginBottom:'1%' }}>{FirstNameError}</Text> : null}

</View>

<View style={appliedStyles.inputBlock}>
<Text style={appliedStyles.inputTitle}>Last Name</Text>
  <TextInput
    style={appliedStyles.halfInput}
    placeholder="Last Name"
    placeholderTextColor="#888"
    value={LastNametext}
    onChangeText={handleLastNameChange}
  />
{LastNameError ? <Text style={{ color: "#003D5B",marginBottom:'1%' }}>{LastNameError}</Text> : null}

  </View>
</View>


<View style={appliedStyles.rowPair}>
<View style={appliedStyles.inputBlock}>
<Text style={appliedStyles.inputTitle}>Email</Text>
        <TextInput
    style={appliedStyles.halfInput}
    autoCapitalize="none" placeholder="Email"
          placeholderTextColor="#888"
          value={Emailtext}
          onChangeText={handleEmailChange}
        />
        {EmailError ? <Text style={{ color: "#003D5B",marginBottom:'1%' }}>{EmailError}</Text> : null}
        </View>

        <View style={appliedStyles.passwordContainer}>
        <View style={appliedStyles.inputBlock}>
        <Text style={appliedStyles.inputTitle}>Password</Text>
  <TextInput
    style={[appliedStyles.halfInput, { paddingRight: 40 }]} 
    secureTextEntry={secureText}
    autoCapitalize="none" placeholder="Enter password"
    placeholderTextColor="#888"
    value={Passwordtext}
    onChangeText={handlePasswordChange}
  />
  <TouchableOpacity onPress={() => setSecureText(!secureText)} style={appliedStyles.eyeIcon}>
    <Icon name={secureText ? 'eye-off' : 'eye'} size={24} color="#BFB4FF" />
  </TouchableOpacity>
  
  </View>
  {PasswordError ? <Text style={{ color: "#003D5B",marginBottom:'1%' }}>{PasswordError}</Text> : null}

</View>


    </View>
   
 <View style={appliedStyles.languageContainer}>
 <Text style={appliedStyles.inputTitle}>Language</Text>
    <LanguageSelector
                selectedLanguages={selectedLanguages} 
                setSelectedLanguages={setSelectedLanguages}
              />
</View>
        <View style={appliedStyles.rowContainer}>
       {/**  <Text style={appliedStyles.forgotText}>Forgot Password?</Text> */}
        </View>
        <View style={{flexDirection:'row',marginTop:30,marginBottom:25}}>
      <Text style={appliedStyles.footer}>Already have an account?</Text>
      <Text style={appliedStyles.CreateAccounttext}
      onPress={()=> navigation.navigate('SignIn')}>Login Here</Text>
      </View>
        <TouchableOpacity
          style={appliedStyles.loginButton}
          disabled={sending}
          onPress={async () => {
            setSending(true);
            await addNewUser(FirstNametext, LastNametext, Emailtext, Passwordtext, selectedLanguages);
            setSending(false);
          }}
        >
          <Text style={appliedStyles.loginText}>{sending ? "SIGNING UP..." : "SIGN UP"}</Text>
        </TouchableOpacity>
      </View>
    </View>
    </ScrollView>
  );
};

const Webstyles = StyleSheet.create({
  intro: { fontSize: 14, lineHeight: 20, color: '#003D5B', marginBottom: 20, alignSelf: 'center' },
  scrollViewContent: {
    paddingBottom: 20,  
  },
  container: {
    justifyContent: 'center',
    alignItems: 'center',
  }, 
  loginBox: {
    width: 700,
    backgroundColor: 'white',
    borderRadius: 10,
    padding: 20,
    alignItems: 'center',
    elevation: 5,
  },

  rowContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    marginVertical: 10,
  },

  forgotText: {
    color: '#BFB4FF',
    fontFamily:'Inter_200ExtraLight',

  },
  loginButton: {
    backgroundColor: '#BFB4FF',
    padding: 12,
    borderRadius: 5,
    width: '100%',
    alignItems: 'center',
  },
  CreateAccounttext:{
    textDecorationLine:'underline',
    color:'#003D5B',
  },
  loginText: {
    color: 'white',
    fontFamily:'Inter_400Regular',

  },
  overlay: 
  {position: "absolute",top: 0,left: 0,right: 0,bottom: 0,backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",alignItems: "center",zIndex: 9999,
  },


  

 
  languageContainer:{
    paddingLeft:20,
    alignSelf:'center',
    fontFamily:'Inter_200ExtraLight',
    fontSize:13,
    width: '50%',
    height: 40,
    marginTop:10,
    marginBottom:15,
    flex: 1,

},
inputBlock: {
  width: '50%', 
},

inputTitle: {
  fontSize: 14,
  marginBottom: 10,
  color: '#003D5B',
},
halfInput: {
  width: 300,
  padding: 10,
  borderWidth: 1,
  borderColor: '#ccc',
  borderRadius: 5,
  fontFamily:'Inter_200ExtraLight',
  fontSize:13,
  height:35
},
rowPair: {
flexDirection: 'row',
gap:20,
justifyContent:'flex-start',
alignSelf:'center',
marginBottom:10,
width:'90%'
},
  passwordContainer: {
    width: '99%',
  },
  eyeIcon: {
    position: 'absolute',
    right:0,
    top: '74%',
    transform: [{ translateY: -12 }],
    zIndex: 1
  },
  
});
const styles = StyleSheet.create({
  intro: { fontSize: 14, lineHeight: 20, color: '#003D5B', marginBottom: 20, alignSelf: 'center' },

  scrollViewContent: {
    flexGrow: 1,
    paddingBottom: 20,  
  },
  
  loginBox: {
    width: '100%',
    backgroundColor: 'white',
    borderRadius: 10,
    padding: 20,
    elevation: 5,
  },

  rowContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
  },

  loginButton: {
    backgroundColor: '#BFB4FF',
    padding: 12,
    borderRadius: 5,
    width: '100%',
    alignItems: 'center',
  },
  CreateAccounttext: {
    textDecorationLine: 'underline',
    color: '#003D5B',
    fontFamily:'Inter_400Regular',
  },
  loginText: {
    color: 'white',
    fontFamily: 'Inter_400Regular',
  },
  overlay: 
  {position: "absolute",top: 0,left: 0,right: 0,bottom: 0,backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",alignItems: "center",zIndex: 9999,
  },

  

  languageContainer: {
    paddingLeft: 0,
    alignSelf: 'center',
    fontFamily: 'Inter_200ExtraLight',
    fontSize: 13,
    width: '100%',
    marginTop: 5,
    marginBottom: 30,
    zIndex:1,
  },

    inputBlock: {
      width: '100%', 
    maxHeight:'auto'
    },
  
    inputTitle: {
      fontSize: 14,
      marginBottom: 5,
      color: '#003D5B',
    },
    halfInput: {
      width: '100%',
      padding: 10,
      borderWidth: 1,
      borderColor: '#ccc',
      borderRadius: 5,
      fontFamily:'Inter_200ExtraLight',
      fontSize:13,
      marginBottom: 8, 
    },
  rowPair: {
    flexDirection: 'column',
    justifyContent: 'space-evenly',
    marginBottom: '1%',  
    height: 'auto',  
  },
  
  passwordContainer: {
    width: '100%',
  },
  eyeIcon: {
    position: 'absolute',
    right: 20,
    top: '60%',
    transform: [{ translateY: -12 }],
    zIndex: 1,
  },
  });
export default SignUpJobSeeker;