package rw.internconnect.application;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import rw.internconnect.internship.InternshipRepository;
@Service
public class ApplicationService {
    private final ApplicationRepository applications; private final InternshipRepository internships;
    public ApplicationService(ApplicationRepository applications,InternshipRepository internships){this.applications=applications;this.internships=internships;}
    public InternshipApplication apply(String studentEmail,String internshipId){
        var internship=internships.findById(internshipId).filter(i->"PUBLISHED".equals(i.getStatus()))
            .orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Published opportunity not found"));
        if(applications.existsByStudentEmailAndInternshipId(studentEmail,internshipId))
            throw new ResponseStatusException(HttpStatus.CONFLICT,"You have already applied to this opportunity");
        InternshipApplication a=new InternshipApplication();a.setStudentEmail(studentEmail);a.setInternshipId(internship.getId());return applications.save(a);
    }
    public List<InternshipApplication> mine(String email){return applications.findByStudentEmailOrderByAppliedAtDesc(email);}
}
